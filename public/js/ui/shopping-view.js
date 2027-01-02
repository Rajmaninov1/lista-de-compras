// Vista Lista (§8, §10): casillas, «Ocultar comprados», modo supermercado, compartir e imprimir.

import { h, icon, btn, restaurarFoco } from './dom.js';
import { DIA_NOMBRE, MODO_NOMBRE } from '../core/menu.js';
import { etiquetaSemana } from '../core/week.js';
import { textoLista } from '../core/share-text.js';
import { compartirTexto } from './share.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja, refrescarHoja } from './sheet.js';
import { mostrarAviso } from './toast.js';
import { cabeceraSemana } from './semana-selector.js';
import { costosLista, pesos } from '../core/costs.js';
import { costoPorModo, modoQueCabe, MODOS_POR_VARIEDAD } from '../core/presupuesto.js';
import { PRODUCTOS, ITEM, TENGO, tiendaDe, TIENDAS_ORDEN, enlaceProducto } from '../data/purchase.js';
import { verDetalles } from './detalle.js';
import { generarLista, listaDeCompra, parteValida, cantConParte, textoUsos, conFraccion, textoUso } from '../core/shopping.js';
import { esDeDespensa, unidadDespensa, textoDespensa } from '../core/despensa.js';
import { PRECIOS_INFO } from '../data/precios-info.js';
import { PRECIO_FUENTE } from '../data/precios.js';

const NOTA_TECNICA = /^(Se usan|Unos |Faltan|Sobran|~|\d+ unidad)/;
const plegadas = new Set();
// La tarjeta del costo: cerrada en una línea («$448.500 a pagar · Ver detalle») hasta que se toca, también en
// pantallas anchas, donde abierta tapaba la lista; se recuerda mientras la app está abierta.
const ANCHO = matchMedia('(min-width: 600px)');
let costoAbierto = null;
const BARRA_ESCRITORIO = matchMedia('(min-width: 1024px)');
// Al cruzar los 600 px, «Por categoría / Por tienda» entra o sale de la pantalla.
ANCHO.addEventListener?.('change', () => { const a = window.__lcApp; if (a?.vista === 'lista' && !a.bienvenida) a.render(); });
// Secciones completas que se abrieron a mano (las completas se pliegan solas).
const abiertas = new Set();
// Grupos «En casa» abiertos (por sección): lo que ya hay en casa va al final de cada sección, plegado.
const enCasaAbiertos = new Set();
// Al imprimir, los grupos «En casa» se abren (la hoja impresa lleva toda la lista).
if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', () => document.querySelectorAll('details.en-casa:not([open])').forEach((d) => { d.open = true; d.dataset.cerrarTrasImprimir = '1'; }));
  window.addEventListener('afterprint', () => document.querySelectorAll('details.en-casa[data-cerrar-tras-imprimir]').forEach((d) => { d.open = false; delete d.dataset.cerrarTrasImprimir; }));
}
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

// El modo supermercado oculta lo comprado (se puede volver a mostrar en la franja); al salir, «Ocultar
// comprados» vuelve a como estaba si lo activó el modo.
let ocultoPorSuper = false;
export function salirModoSuper(app) {
  liberarWakeLock();
  if (ocultoPorSuper && app.state.prefs.ocultarComprados) app.state = S.setPref(app.state, 'ocultarComprados', false);
  ocultoPorSuper = false;
  app.commitPrefs('modoSuper', false);
}

function entrarModoSuper(app) {
  ocultoPorSuper = !app.state.prefs.ocultarComprados;
  if (ocultoPorSuper) app.state = S.setPref(app.state, 'ocultarComprados', true);
  app.commitPrefs('modoSuper', true);
  aplicarWakeLock(app);
}

// Compartir: todo o solo lo que falta y, con la compra dividida, cuál de las dos.
const COMPRA_NOMBRE = { 1: 'Primera compra: lunes a miércoles', 2: 'Segunda compra: jueves a domingo' };
const opcCompartir = { soloFaltan: false, compra: null };
function compartir(app, opener) {
  const sem = app.semanaElegida();
  // Si ya se compró o se tiene algo, casi siempre se quiere enviar lo que falta: se abre así (se puede cambiar).
  opcCompartir.soloFaltan = Object.keys(sem.compras ?? {}).length > 0 || Object.keys(sem.parte ?? {}).length > 0 || (sem.extras ?? []).some((x) => x.hecho);
  const dos = !!app.state.config.dosCompras;
  if (opcCompartir.compra === null || (!dos && opcCompartir.compra)) opcCompartir.compra = dos ? compraVista(app) : 0;
  const textoActual = () => {
    const lista = listaDeCompra(sem.lista, opcCompartir.compra);
    return textoLista(lista, sem.compras, etiquetaSemana(sem.weekId), costosLista(lista, sem.compras, sem.parte), {
      extras: sem.extras, parte: sem.parte, soloFaltan: opcCompartir.soloFaltan, subtitulo: opcCompartir.compra ? COMPRA_NOMBRE[opcCompartir.compra] : '',
    });
  };
  // Vista previa: lo que se va a enviar, como en «Compartir el menú».
  const vista = h('pre', { class: 'compartir-menu-vista', 'aria-label': 'Vista previa del mensaje', tabindex: '0', 'data-fk': 'compartir-vista' });
  const pintarVista = () => { vista.textContent = textoActual(); };
  const enviar = () => {
    const texto = textoActual();
    cerrarHoja();
    compartirTexto(texto, { titulo: 'Lista de compras', avisoCopiado: 'Lista copiada', etiqueta: 'Texto de la lista' });
  };
  const grupo = (etiqueta, fk, opciones, valor, poner) => h('fieldset', { class: 'compartir-grupo' },
    h('legend', { text: etiqueta }),
    h('div', { class: 'segmentado' }, opciones.map(([v, t]) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(valor() === v), 'data-fk': `${fk}-${v}`,
      onclick: (e) => { poner(v); e.currentTarget.parentElement.querySelectorAll('.segmento').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); pintarVista(); },
    }, t))));
  pintarVista();
  abrirHoja((cuerpo) => {
    cuerpo.append(
      grupo('Qué enviar', 'compartir-que', [[false, 'Toda la lista'], [true, 'Solo lo que falta']], () => opcCompartir.soloFaltan, (v) => { opcCompartir.soloFaltan = v; }),
      dos ? grupo('Compra', 'compartir-compra', [[1, 'Primera'], [2, 'Segunda'], [0, 'Las dos']], () => opcCompartir.compra, (v) => { opcCompartir.compra = v; }) : null,
      h('p', { class: 'ayuda-texto', text: '«Solo lo que falta» quita lo comprado y lo que ya hay en casa: útil para enviárselo a quien va a comprar.' }),
      vista,
      btn('Compartir', { icon: 'share', cls: 'btn-primario', onClick: enviar, attrs: { 'data-fk': 'compartir-enviar', 'data-autofocus': '' } }));
  }, { titulo: 'Compartir la lista', opener });
}

// Compra que se ve con la compra dividida: la elegida, o la que toca hoy (de jueves a domingo, la segunda).
function compraVista(app) {
  if (app.compraVista === 1 || app.compraVista === 2) return app.compraVista;
  if (app.semanaVista === 'proxima') return 1;
  const d = app.now().getDay();
  return d === 0 || d >= 4 ? 2 : 1;
}

function selectorOrden(app, { alCambiar } = {}) {
  const porTienda = app.state.prefs.listaPorTienda;
  return h('div', { class: 'segmentado lista-orden', role: 'group', 'aria-label': 'Agrupar la lista' },
    [[false, 'Por categoría'], [true, 'Por tienda']].map(([v, t]) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(porTienda === v), 'data-fk': `orden-${v ? 'tienda' : 'categoria'}`,
      onclick: () => { alCambiar?.(); if (porTienda !== v) app.commitPrefs('listaPorTienda', v); },
    }, t)));
}

function abrirMenuLista(app, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(
      h('p', { class: 'lista-mas-titulo', text: 'Agrupar la lista' }),
      selectorOrden(app, { alCambiar: () => cerrarHoja() }));
    cuerpo.append(h('div', { class: 'lista-acciones' },
      btn('Desmarcar todo', {
        icon: 'undo', attrs: { 'data-autofocus': '' },
        onClick: () => {
          cerrarHoja();
          if (app.semanaVista === 'proxima') app.commit((st) => S.desmarcarTodoProxima(st), 'Desmarcar todo (próxima semana)', { aviso: 'Todo desmarcado' });
          else app.commit((st) => S.desmarcarTodo(st), 'Desmarcar todo', { aviso: 'Todo desmarcado' });
        },
      }),
      btn('Despensa', { icon: 'list', attrs: { 'data-fk': 'abrir-despensa' }, onClick: () => abrirDespensa(app) }),
      app.state.prefs.modoSuper ? btn('Compartir la lista', { icon: 'share', attrs: { 'data-fk': 'compartir-super' }, onClick: () => compartir(app, opener) }) : null,
      // «Ir de compras» ya está, grande, en la franja de la lista: aquí solo la salida del modo supermercado.
      app.state.prefs.modoSuper ? btn('Salir del modo supermercado', {
        icon: 'cart', onClick: () => { cerrarHoja(); salirModoSuper(app); },
      }) : null),
    h('label', { class: 'interruptor lista-dividir' },
      h('input', {
        type: 'checkbox', role: 'switch', checked: !!app.state.config.dosCompras, 'data-fk': 'dos-compras',
        onchange: (e) => {
          const v = e.target.checked;
          app.compraVista = null;
          cerrarHoja();
          app.commit((st) => S.setDosCompras(st, v), v ? 'Dividir en dos compras' : 'Una sola compra', { aviso: v ? 'Lista dividida en dos compras' : 'Lista en una sola compra' });
        },
      }),
      h('span', {}, h('strong', { text: 'Dividir en dos compras' }),
        h('span', { class: 'ayuda-texto', text: 'Lo fresco (frutas, hojas, carne y pescado) se divide: de lunes a miércoles en la primera compra, de jueves a domingo en la segunda. Lo demás va en la primera.' }))));
  }, { titulo: 'Lista: más acciones', opener });
}

export function renderLista(app, root) {
  const sem = app.semanaElegida();
  const { compras, cambiados, extras, parte } = sem;
  const dos = !!app.state.config.dosCompras;
  const compra = dos ? compraVista(app) : 0;
  const lista = listaDeCompra(sem.lista, compra);
  const ocultar = app.state.prefs.ocultarComprados;
  const items = lista.flatMap((g) => g.items);
  const total = items.length + extras.length;
  const hechos = items.filter((i) => compras[i.id] !== undefined).length + extras.filter((x) => x.hecho).length;
  const superM = app.state.prefs.modoSuper;
  const masAcciones = (cls = '') => btn('Más acciones de la lista', { icon: 'menu', soloIcono: true, cls: `btn-icono ${cls}`, onClick: (e) => abrirMenuLista(app, e.currentTarget), attrs: { 'data-fk': 'menu-lista' } });

  // Franja fija con el progreso: encima de los productos; en modo supermercado reemplaza a la barra superior.
  const franja = h('div', { class: 'franja-lista' },
    h('div', { class: 'progreso', role: 'img', 'aria-label': `${hechos} de ${total} comprados` },
      h('span', { class: 'progreso-num', 'aria-hidden': 'true', text: `${hechos}/${total}` }),
      h('progress', { max: String(total || 1), value: String(hechos), 'aria-hidden': 'true' })),
    h('label', { class: 'interruptor' },
      h('input', { type: 'checkbox', role: 'switch', checked: ocultar, 'data-fk': 'ocultar', onchange: (e) => app.commitPrefs('ocultarComprados', e.target.checked) }),
      h('span', { text: 'Ocultar comprados' })),
    superM ? app.botonDeshacerGlobal('en-franja') : null,
    superM ? masAcciones() : btn('Ir de compras', { icon: 'cart', cls: 'btn-primario btn-ir-compras', onClick: () => entrarModoSuper(app), attrs: { 'data-fk': 'ir-compras', title: 'Modo supermercado: casillas grandes, oculta lo comprado y la pantalla no se apaga' } }),
    superM ? btn('Salir del modo supermercado', { icon: 'exit', soloIcono: true, cls: 'btn-icono', onClick: () => salirModoSuper(app), attrs: { 'data-fk': 'salir-super' } }) : null);
  if (superM) root.append(franja);

  // En el teléfono, Compartir e Imprimir son solo iconos junto al título.
  const acciones = h('div', { class: 'lista-botones no-imprimir' },
    btn('Compartir', { icon: 'share', cls: 'btn-compacto', onClick: (e) => compartir(app, e.currentTarget), attrs: { 'data-fk': 'compartir', 'aria-label': 'Compartir la lista' } }),
    btn('Imprimir', { icon: 'print', cls: 'btn-compacto', onClick: () => window.print(), attrs: { 'data-fk': 'imprimir', 'aria-label': 'Imprimir la lista' } }),
    superM ? null : masAcciones());
  // Teléfono y tableta: los botones van en la barra de arriba, que ya dice «Lista de compras».
  const enBarra = !superM && !BARRA_ESCRITORIO.matches;
  if (enBarra) app.barraAcciones = acciones;
  // En la tienda, Compartir e Imprimir y el aviso del menú no sirven: Compartir queda en «Más acciones».
  root.append(...cabeceraSemana(app, sem, { titulo: 'Lista de compras', clsTitulo: 'lista-titulo', acciones: enBarra || superM ? null : acciones, compacta: superM }));

  const pend = sem.proxima || superM ? [] : app.pendientes();
  if (pend.length) {
    root.append(h('div', { class: 'aviso-pendientes', role: 'note' }, icon('alert'), h('span', { text: 'Hay días por revisar: ' }),
      pend.map((d, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: d }) }, DIA_NOMBRE[d])])));
  }

  if (dos) {
    root.append(h('div', { class: 'segmentado selector-compra', role: 'group', 'aria-label': 'Compra' },
      [[1, 'Primera compra', 'lun a mié'], [2, 'Segunda compra', 'jue a dom']].map(([v, t, sub]) => h('button', {
        type: 'button', class: 'segmento', 'aria-pressed': String(compra === v), 'data-fk': `compra-${v}`,
        onclick: () => { app.compraVista = v; app.render(); },
      }, h('span', { text: t }), h('span', { class: 'segmento-sub', text: sub })))));
  }

  if (!superM) root.append(franja);

  const costos = costosLista(lista, compras, parte);
  // Lo que falta por pagar de lo que va al carrito: en la tienda, para saber si alcanza.
  const faltaDe = (its) => its.reduce((t, i) => t + (compras[i.id] === undefined ? costos.items[i.id]?.compra ?? 0 : 0), 0);
  if (superM && costos.compra) {
    root.append(h('p', { class: 'super-falta', 'data-fk': 'super-falta', 'aria-live': 'polite' },
      'Falta ', h('strong', { text: `~${pesos(faltaDe(items))}` }), ` de ${pesos(costos.compra)}`));
  }
  if (!superM) {
    const ahorro = compra || sem.proxima ? null : ahorroVisible(app, costos);
    const pres = compra ? null : app.state.config.presupuesto;
    root.append(resumenCosto(costos, app.hogar().length, compra, ahorro, pres));
    // Si la semana se pasa del presupuesto y otro menú cabe, la salida va a la vista, sin abrir el detalle.
    if (pres && ahorro?.cabe && costos.compra > pres) {
      root.append(h('p', { class: 'costo-atajo' }, btn(`Que quepa: menú ${MODO_NOMBRE[ahorro.modo]} (≈\u00a0${pesos(ahorro.costo)})`, {
        cls: 'btn-primario', onClick: ahorro.aplicar, attrs: { 'data-fk': 'atajo-que-quepa' },
      })));
    }
  }

  const porTienda = app.state.prefs.listaPorTienda;
  const grupos = gruposVista(lista, porTienda);
  const hechosDe = (g) => g.items.filter((i) => compras[i.id] !== undefined).length;
  const estaPlegada = (g) => plegadas.has(g.cat) || (hechosDe(g) === g.items.length && !abiertas.has(g.cat));
  // Índice: salta a una sección (y la abre); las completas van al final, en verde y con ✓.
  const indice = [...grupos].sort((x, y) => (hechosDe(x) === x.items.length) - (hechosDe(y) === y.items.length));
  // «Por categoría / Por tienda»: a la vista desde 600 px; en el teléfono, en «Más acciones» (se cambia poco).
  root.append(h('div', { class: 'lista-navegacion no-imprimir' },
    ANCHO.matches ? selectorOrden(app) : null,
    h('nav', { class: 'lista-indice', 'aria-label': 'Ir a una sección' }, indice.map((g) => {
      const n = hechosDe(g); const completa = n === g.items.length;
      return h('button', {
        type: 'button', class: `indice-chip ${completa ? 'completa' : ''}`, 'data-fk': `ir-${g.cat}`,
        'aria-label': completa ? `${g.nombre}: listo` : `${g.nombre}, ${n} de ${g.items.length}`,
        onclick: () => irASeccion(app, g.cat),
      }, completa ? icon('check', 'icono-mini') : null, h('span', { text: g.nombre }), h('span', { class: 'indice-cuenta', text: completa ? 'listo' : `${n}/${g.items.length}` }));
    }))));

  const contenedor = h('div', { class: 'lista-grupos' });
  let visibles = 0;
  for (const g of grupos) {
    const vis = g.items.filter((i) => !(ocultar && compras[i.id] !== undefined));
    const bloque = h('section', { class: `categoria ${vis.length ? '' : 'categoria-vacia'}`, 'data-cat': g.cat });
    const plegada = estaPlegada(g);
    const cid = `cat-${g.cat}`;
    const hechosCat = hechosDe(g);
    // En la tienda, cada sección dice lo que le falta; fuera de ella, su total a pagar.
    const costoCat = superM ? faltaDe(g.items) : g.items.reduce((t, i) => t + (compras[i.id] === TENGO ? 0 : costos.items[i.id]?.compra ?? 0), 0);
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
    const yaEnCasa = g.items.filter((i) => compras[i.id] === TENGO);
    for (const it of g.items) {
      if (!(ocultar && compras[it.id] !== undefined)) visibles += 1;
      if (compras[it.id] !== TENGO) ul.append(filaItem(app, it, { compras, cambiados, parte, costos, ocultar }));
    }
    // Lo que ya hay en casa («Ya lo tengo» o la despensa) va al final, en una línea que se abre al tocarla.
    if (yaEnCasa.length) {
      ul.append(h('li', { class: `en-casa-grupo ${ocultar ? 'oculto-pantalla' : ''}` }, h('details', {
        class: 'en-casa', open: enCasaAbiertos.has(g.cat),
        ontoggle: (e) => { if (e.currentTarget.open) enCasaAbiertos.add(g.cat); else enCasaAbiertos.delete(g.cat); },
      }, h('summary', { 'data-fk': `en-casa-${g.cat}` }, h('span', { class: 'en-casa-titulo', text: `En casa (${yaEnCasa.length})` }),
        h('span', { class: 'en-casa-nombres', text: yaEnCasa.map((i) => i.nombre).join(', ') })),
      h('ul', { class: 'items' }, yaEnCasa.map((it) => filaItem(app, it, { compras, cambiados, parte, costos, ocultar }))))));
    }
    bloque.append(ul);
    contenedor.append(bloque);
  }
  contenedor.append(seccionExtras(app, extras, ocultar));
  visibles += extras.filter((x) => !(ocultar && x.hecho)).length;
  root.append(contenedor);
  if (ocultar && visibles === 0 && total) root.append(h('p', { class: 'vacio', text: dos ? `Todo comprado en la ${compra === 1 ? 'primera' : 'segunda'} compra` : 'Todo comprado' }));
}

// Una fila de la lista: casilla, nombre y precio; cantidad con una sola acción («Ya lo tengo»); notas.
// Lo demás (para qué es, el producto concreto, «Tengo una parte» o cuánto hay en la despensa) va en la ficha
// del artículo, que se abre al tocar el nombre. En modo supermercado el nombre marca la casilla.
function filaItem(app, it, { compras, cambiados, parte, costos, ocultar }) {
  const marcado = compras[it.id] !== undefined;
  const tengo = compras[it.id] === TENGO;
  const oculto = ocultar && marcado;
  const cambio = cambiados.includes(it.id);
  const cst = costos.items[it.id];
  const base = it.item ?? it.id;
  const k = parte[it.id];
  const cubre = !!it.despensa?.cubre && tengo;
  const conParte = !tengo && !esDeDespensa(base) && parteValida(it, k);
  // Vista sencilla: sin las notas técnicas (pesos usados, faltantes, precio sin verificar); quedan las prácticas.
  const notas = (it.notas ?? []).filter((n) => verDetalles() || !NOTA_TECNICA.test(n));
  if (conParte) notas.unshift(`De ${it.cant}, ya hay ${k} en casa`);
  if (cst?.envase && !cubre) notas.push(`El ${ITEM[base].pres.nombre} cuesta ~${pesos(cst.envase)}; el total cuenta solo lo de esta semana`);
  if (cst?.fuente === 'estimado' && verDetalles()) notas.push('Precio estimado, sin verificar');
  const precio = tengo ? h('span', { class: 'item-costo item-en-casa', text: 'En casa' })
    : cst ? h('span', { class: 'item-costo' }, pesos(cst.compra), cst.envase ? h('span', { class: 'item-costo-sub', text: 'esta semana' }) : h('span', { class: 'sr-only', text: ' a pagar' })) : null;
  // Varias etiquetas del mismo casillero (cantidad, notas): los botones quedan fuera de ellas.
  const cid2 = `chk-${it.id}`;
  const superM = app.state.prefs.modoSuper;
  const nombre = superM ? h('label', { class: 'item-nombre', for: cid2, text: it.nombre })
    : h('button', {
      type: 'button', class: 'item-nombre item-ficha', 'data-fk': `ficha-${it.id}`, 'aria-haspopup': 'dialog',
      'aria-label': `${it.nombre}: para qué es y más opciones`,
      onclick: (e) => abrirFicha(app, it, e.currentTarget),
    }, h('span', { text: it.nombre }), icon('right', 'icono-mini item-ficha-icono'));
  const ref = resumenProducto(base);
  return h('li', { class: `item ${marcado ? 'marcado' : ''} ${tengo ? 'tengo' : ''} ${oculto ? 'oculto-pantalla' : ''}` }, h('div', {
    class: 'item-fila',
    // El espacio libre de la fila también marca (como cuando toda la fila era una etiqueta).
    onclick: (e) => { if (e.target === e.currentTarget || e.target.classList.contains('item-textos') || e.target.classList.contains('item-cabeza')) e.currentTarget.querySelector('input').click(); },
  },
    h('input', {
      type: 'checkbox', id: cid2, checked: marcado, 'data-fk': `item-${it.id}`,
      'aria-label': it.nombre,
      // Lo que alcanza con la despensa se desmarca diciendo cuánto hay en realidad.
      onchange: (e) => { if (cubre) { e.target.checked = true; abrirDespensaItem(app, base, e.target); } else marcarItem(app, it, e.target.checked, e.target); },
    }),
    h('div', { class: 'item-textos' },
      h('div', { class: 'item-cabeza' }, nombre, precio ? h('label', { for: cid2 }, precio) : null),
      h('div', { class: 'item-linea' },
        h('label', { class: 'item-cant', for: cid2, text: conParte ? cantConParte(it, k) : it.cant ?? it.texto }),
        cubre ? null : h('button', {
          type: 'button', class: 'item-tengo no-imprimir', 'aria-pressed': String(tengo), 'data-fk': `tengo-${it.id}`,
          'aria-label': `Ya tengo ${it.nombre.toLowerCase()} en casa`, title: 'Ya hay en casa: no se compra ni se suma a lo que se paga',
          onclick: (e) => marcarItem(app, it, !tengo, e.currentTarget, TENGO),
        }, tengo ? icon('check', 'icono-mini') : null, 'Ya lo tengo')),
      notas.length ? h('label', { class: 'item-notas', for: cid2, text: `${notas.join('. ')}.` }) : null,
      // Lo perecedero que conviene repartir: un toque divide toda la lista en dos compras.
      // En la tienda no: reorganizaría la lista a media compra (el consejo queda en la nota).
      !superM && it.dosCompras && notas.some((n) => n.startsWith('Mejor en dos compras')) ? h('button', {
        type: 'button', class: 'btn-enlace item-dividir no-imprimir', 'data-fk': `dividir-${it.id}`,
        onclick: () => { app.compraVista = null; app.commit((st) => S.setDosCompras(st, true), 'Dividir en dos compras', { aviso: 'Lista dividida en dos compras' }); },
      }, 'Dividir la lista en dos compras') : null,
      cambio ? h('span', { class: 'item-cambio', text: 'cantidad cambió' }) : null,
      // En papel no hay ficha: el producto concreto va en una línea.
      ref ? h('p', { class: 'item-producto solo-imprimir', text: ref }) : null)));
}

// Ficha del artículo: cuánto y cuánto cuesta, para qué es, el producto concreto y lo que hay en casa.
// Los botones de «en casa» reemplazan esta hoja por la suya (no se apilan) y el foco vuelve a la fila.
function abrirFicha(app, it, opener) {
  const sem = app.semanaElegida();
  const base = it.item ?? it.id;
  const tengo = sem.compras[it.id] === TENGO;
  const k = sem.parte[it.id];
  const conParte = !tengo && !esDeDespensa(base) && parteValida(it, k);
  const p = PRODUCTOS[base];
  const e = p ? enlaceProducto(p) : null;
  abrirHoja((cuerpo) => {
    cuerpo.append(...[
      h('p', { class: 'ficha-cant' }, h('strong', { text: conParte ? cantConParte(it, k) : it.cant ?? it.texto }),
        conParte ? h('span', { class: 'ficha-sub', text: ` (de ${it.cant}; ya hay ${k} en casa)` }) : null),
      // El peso de lo que se compra por unidades, también en la vista sencilla: sirve para pedirlo o pesarlo.
      ...(it.notas ?? []).filter((n) => n.startsWith('Unos ')).map((n) => h('p', { class: 'ficha-peso', 'data-fk': 'ficha-peso', text: `${n}.` })),
      h('h3', { class: 'ficha-sub-titulo', text: 'Para qué es' }),
      h('p', { class: 'item-usos-txt', text: `${textoUsos(it.usos)}.` }),
      POLVOS_PROTEINA.has(base) ? h('p', { class: 'ayuda-texto', text: 'Está en la cena porque su proteína sale más barata que la del yogur, la leche o el queso.' }) : null,
      ITEM[base]?.guia ? h('h3', { class: 'ficha-sub-titulo', text: 'Cómo es y dónde se consigue' }) : null,
      ITEM[base]?.guia ? h('p', { class: 'ayuda-texto', 'data-fk': 'ficha-guia', text: ITEM[base].guia }) : null,
      PRECIO_FUENTE[base] === 'estimado' ? h('p', { class: 'ayuda-texto', 'data-fk': 'ficha-estimado', text: 'El precio es una estimación (todavía no hay compra del hogar ni precio del DANE): confírmalo en tu tienda.' }) : null,
      p ? h('h3', { class: 'ficha-sub-titulo', text: 'Qué comprar' }) : null,
      p ? h('p', { class: 'item-producto-resumen', text: resumenProducto(base) }) : null,
      p?.detalle ? h('p', { class: 'item-producto-txt', text: `${mayus(p.detalle)}.` }) : null,
      e ? h('p', {}, h('a', { class: 'item-producto-link', href: e.url, target: '_blank', rel: 'noopener noreferrer' },
        e.texto, icon('externo', 'icono-mini'), h('span', { class: 'sr-only', text: ' (se abre en otra pestaña)' }))) : null,
      esDeDespensa(base) ? h('div', { class: 'hoja-acciones' }, btn(it.despensa ? `Hay ${textoDespensa(base, it.despensa.hay)}: corregir` : '¿Cuánto hay en casa?', {
        icon: 'list', attrs: { 'data-fk': `desp-${it.id}` }, onClick: () => abrirDespensaItem(app, base, opener),
      })) : it.fraccionable && !tengo ? h('div', { class: 'hoja-acciones' }, btn(conParte ? `Hay ${k} en casa: cambiar` : 'Tengo una parte', {
        icon: 'minus', attrs: { 'data-fk': `parte-${it.id}`, 'aria-pressed': String(conParte) }, onClick: () => abrirParte(app, it, opener),
      })) : null].filter(Boolean));
  }, { titulo: it.nombre, opener, clase: 'hoja-ficha' });
}

// «Tengo parte»: cuántos envases o unidades hay en casa (de 0 a n − 1); en caja cuenta solo lo que falta.
function abrirParte(app, it, opener) {
  const sem = app.semanaElegida();
  const wid = sem.proxima ? sem.weekId : null;
  const { n, nombre, plural } = it.fraccionable;
  let k = parteValida(it, sem.parte[it.id]) ? sem.parte[it.id] : 1;
  abrirHoja((cuerpo) => {
    const valor = h('output', { class: 'parte-valor', 'aria-live': 'polite' });
    const resumen = h('p', { class: 'parte-resumen' });
    const menos = btn('Una menos', { icon: 'minus', soloIcono: true, cls: 'btn-icono', attrs: { 'data-fk': 'parte-menos' }, onClick: () => { k = Math.max(1, k - 1); pintar(); } });
    const mas = btn('Una más', { icon: 'plus', soloIcono: true, cls: 'btn-icono', attrs: { 'data-fk': 'parte-mas' }, onClick: () => { k = Math.min(n - 1, k + 1); pintar(); } });
    const pintar = () => {
      valor.textContent = `${k} ${k === 1 ? nombre : plural}`;
      resumen.textContent = `La lista pide ${it.cant}: compra ${cantConParte(it, k)}.`;
      menos.disabled = k <= 1; mas.disabled = k >= n - 1;
    };
    pintar();
    const guardar = (v) => {
      cerrarHoja();
      app.commit((st) => S.setParte(st, wid, it.id, v), v ? `Tengo ${v} de ${it.nombre}` : `Quitar «tengo parte» de ${it.nombre}`, { aviso: v ? `Se compra ${cantConParte(it, v)}` : undefined });
    };
    cuerpo.append(
      h('p', { text: `¿Cuántas ${plural} de ${it.nombre.toLowerCase()} hay ya en casa?` }),
      h('div', { class: 'parte-control' }, menos, valor, mas),
      resumen,
      h('div', { class: 'hoja-acciones' },
        btn('Guardar', { cls: 'btn-primario', onClick: () => guardar(k), attrs: { 'data-fk': 'parte-guardar', 'data-autofocus': '' } }),
        parteValida(it, sem.parte[it.id]) ? btn('No tengo nada', { onClick: () => guardar(0), attrs: { 'data-fk': 'parte-quitar' } }) : null));
  }, { titulo: it.nombre, opener });
}

// Despensa (core/despensa.js): cuánto hay en casa antes de comprar, en la semana que se ve (esta o la próxima).
function abrirDespensaItem(app, id, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(...cuerpoDespensaItem(app, id, { alGuardar: () => cerrarHoja() }));
  }, { titulo: ITEM[id].nombre, opener });
}

// El control de «cuánto hay» de un artículo: en su propia hoja (desde la lista) o dentro de la despensa.
function cuerpoDespensaItem(app, id, { alGuardar, volver = null }) {
  const sem = app.semanaElegida();
  const wid = sem.proxima ? sem.weekId : null;
  const fila = sem.lista.flatMap((g) => g.items).find((x) => (x.item ?? x.id) === id);
  const nombre = ITEM[id].nombre;
  const u = unidadDespensa(id);
  const max = u.factor === 1 ? 5000 : id === 'huevos' ? 90 : 10;
  const orig = sem.stock?.[id] ?? 0;
  // Lo que hay, exacto; el control va por pasos. Si no se toca, se conserva el valor exacto (abrir y
  // guardar no lo redondea: «un poco» no pasa a «nada»).
  let n = Math.round((orig / u.factor) / u.paso) * u.paso;
  let tocado = false;
  {
    const valor = h('output', { class: 'parte-valor', 'aria-live': 'polite' });
    const menos = btn('Menos', { icon: 'minus', soloIcono: true, cls: 'btn-icono', attrs: { 'data-fk': 'desp-menos' }, onClick: () => { n = Math.max(0, +(n - u.paso).toFixed(2)); tocado = true; pintar(); } });
    const mas = btn('Más', { icon: 'plus', soloIcono: true, cls: 'btn-icono', attrs: { 'data-fk': 'desp-mas' }, onClick: () => { n = Math.min(max, +(n + u.paso).toFixed(2)); tocado = true; pintar(); } });
    const pintar = () => {
      valor.textContent = !tocado && orig > 0 ? textoDespensa(id, orig) : n === 0 ? 'Nada' : `${u.factor === 1 || id === 'huevos' ? n : conFraccion(n)} ${u.unidad(n)}`;
      menos.disabled = n <= 0; mas.disabled = n >= max;
    };
    pintar();
    const guardar = (v) => {
      alGuardar();
      const g = v === null ? orig : v * u.factor;
      app.commit((st) => S.setDespensa(st, wid, id, g), `Despensa: ${nombre}`, { aviso: g > 0 ? `${nombre}: hay ${textoDespensa(id, g)}` : `${nombre}: no hay en casa` });
    };
    return [
      volver ? h('p', {}, btn('Volver a la despensa', { icon: 'left', cls: 'btn-enlace', onClick: volver, attrs: { 'data-fk': 'desp-volver' } })) : null,
      volver ? h('h3', { class: 'desp-item-titulo', text: nombre }) : null,
      h('p', { text: sem.proxima ? `¿Cuánto habrá de ${nombre.toLowerCase()} en casa el lunes, antes de comprar?` : `¿Cuánto hay de ${nombre.toLowerCase()} en casa, antes de comprar?` }),
      h('div', { class: 'parte-control' }, menos, valor, mas),
      h('p', { class: 'parte-resumen', text: fila ? `Esta semana se usan ~${textoUso(fila.uso, ITEM[id].liquido)}. Lo que hay se descuenta de la lista; la semana siguiente se suma lo que marques como comprado y se resta lo que pide el menú.` : 'Esta semana no se usa: queda para las siguientes.' }),
      h('div', { class: 'hoja-acciones' },
        btn('Guardar', { cls: 'btn-primario', onClick: () => guardar(tocado ? n : null), attrs: { 'data-fk': 'desp-guardar', 'data-autofocus': '' } }),
        btn('No hay nada', { onClick: () => guardar(0), attrs: { 'data-fk': 'desp-nada' } }))].filter(Boolean);
  }
}

// Toda la despensa: lo que hay y lo que pide esta semana de lo que dura varias semanas.
// Primero lo que pide esta semana; lo que no se usa, plegado aparte (con lo que hay, si hay).
function listasDespensa(app, ids, filas, sem, editar) {
  const fila = (id) => {
    const hay = sem.stock?.[id] ?? 0;
    const f = filas.get(id);
    // «Se compran 2 paquetes», «Se compra 1 bolsa» / «~370 g».
    const varios = /^(\d+)/.exec(f?.cant ?? '')?.[1] > 1;
    const estado = !f ? 'No se usa esta semana' : f.despensa?.cubre ? 'Alcanza para esta semana' : `Se compra${varios ? 'n' : ''} ${f.cant}`;
    return h('li', {}, h('button', {
      type: 'button', class: 'persona-fila fila-ajuste', 'data-fk': `despensa-${id}`, onclick: () => editar(id),
    }, h('span', { class: 'persona-fila-texto' }, h('span', { class: 'persona-fila-nombre', text: ITEM[id].nombre }),
      // «No hay» es lo normal: no se repite en cada fila; lo que sí hay lo dice primero.
      h('span', { class: 'persona-fila-meta', text: hay > 0 ? `Hay ${textoDespensa(id, hay)} · ${estado.charAt(0).toLowerCase()}${estado.slice(1)}` : estado })), icon('right')));
  };
  // Lo que tiene cantidad apuntada, arriba (para verlo de un vistazo); el resto en su orden.
  const conStock = (id) => ((sem.stock?.[id] ?? 0) > 0 ? 0 : 1);
  const usados = ids.filter((id) => filas.has(id)).sort((a, b) => conStock(a) - conStock(b));
  const otros = ids.filter((id) => !filas.has(id)).sort((a, b) => conStock(a) - conStock(b));
  return [
    h('ul', { class: 'personas-lista despensa-lista' }, usados.map(fila)),
    otros.length ? h('details', { class: 'despensa-otros', 'data-fk': 'despensa-otros' },
      h('summary', { text: `${otros.length} ${otros.length === 1 ? 'que no se usa' : 'que no se usan'} esta semana` }),
      h('ul', { class: 'personas-lista despensa-lista' }, otros.map(fila))) : null,
  ];
}

function abrirDespensa(app) {
  const sem = app.semanaElegida();
  const filas = new Map(sem.lista.flatMap((g) => g.items).filter((x) => esDeDespensa(x.item ?? x.id)).map((x) => [x.item ?? x.id, x]));
  const ids = [...new Set([...filas.keys(), ...Object.keys(sem.stock ?? {})])].sort((a, b) => ITEM[a].nombre.localeCompare(ITEM[b].nombre, 'es'));
  // Cada artículo se edita dentro de la misma hoja; al guardar o volver, la lista sigue donde estaba.
  let editando = null; let volverA = null;
  const editar = (id) => { editando = id; refrescarHoja(); document.querySelector('[data-fk="desp-guardar"]')?.focus(); };
  const alLista = () => {
    const id = editando; editando = null; volverA = id; refrescarHoja();
  };
  abrirHoja((cuerpo) => {
    const s = app.semanaElegida();
    if (editando) { cuerpo.append(...cuerpoDespensaItem(app, editando, { alGuardar: alLista, volver: alLista })); return; }
    const filasAhora = new Map(s.lista.flatMap((g) => g.items).filter((x) => esDeDespensa(x.item ?? x.id)).map((x) => [x.item ?? x.id, x]));
    const idsAhora = [...new Set([...filasAhora.keys(), ...Object.keys(s.stock ?? {}), ...ids])].sort((a, b) => ITEM[a].nombre.localeCompare(ITEM[b].nombre, 'es'));
    cuerpo.append(
      h('p', { class: 'ayuda-texto', text: `Lo que ya hay en casa se descuenta de la lista. Toca un artículo para decir cuánto ${s.proxima ? 'habrá el lunes' : 'hay'}.` }),
      ...listasDespensa(app, idsAhora, filasAhora, s, editar));
    if (volverA) {
      const fk = `despensa-${volverA}`; volverA = null;
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
        if (!el) return;
        el.closest('details')?.setAttribute('open', '');
        el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true });
      });
    }
  }, { titulo: sem.proxima ? 'Despensa (próxima semana)' : 'Despensa' });
}

// Cosas propias: lo que no sale del menú (café, jabón…). Se marcan como las demás, no suman al costo y se
// borran al empezar la semana siguiente.
function seccionExtras(app, extras, ocultar) {
  const sem = app.semanaElegida();
  const wid = sem.proxima ? sem.weekId : null;
  const hechos = extras.filter((x) => x.hecho).length;
  const ul = h('ul', { class: 'items' }, extras.map((x) => {
    const id = `extra-${x.id}`;
    return h('li', { class: `item item-extra ${x.hecho ? 'marcado' : ''} ${ocultar && x.hecho ? 'oculto-pantalla' : ''}` }, h('div', { class: 'item-fila' },
      h('input', {
        type: 'checkbox', id, checked: x.hecho, 'data-fk': id,
        onchange: (e) => app.commit((st) => S.marcarExtra(st, wid, x.id, e.target.checked), `${e.target.checked ? 'Marcar' : 'Desmarcar'} ${x.nombre}`,
          { aviso: e.target.checked && ocultar ? 'Marcado como comprado' : undefined }),
      }),
      h('div', { class: 'item-textos' }, h('label', { class: 'item-cabeza', for: id }, h('span', { class: 'item-nombre', text: x.nombre }))),
      btn(`Quitar ${x.nombre}`, {
        icon: 'close', soloIcono: true, cls: 'btn-icono btn-quitar no-imprimir', attrs: { 'data-fk': `quitar-${x.id}` },
        onClick: () => { app.commit((st) => S.quitarExtra(st, wid, x.id), `Quitar ${x.nombre}`, { aviso: `${x.nombre}: quitado` }); restaurarFoco('extra-nombre'); },
      })));
  }));
  const campo = h('input', { type: 'text', class: 'campo', id: 'extra-nombre', 'data-fk': 'extra-nombre', maxlength: String(S.LARGO_EXTRA), placeholder: 'Café, jabón, servilletas…', autocomplete: 'off', enterkeyhint: 'done' });
  const form = h('form', {
    class: 'extra-form no-imprimir',
    onsubmit: (e) => {
      e.preventDefault();
      const nombre = campo.value.trim();
      if (!nombre) { campo.focus(); return; }
      const r = app.commit((st) => S.agregarExtra(st, wid, nombre), `Añadir ${nombre}`);
      if (r === null) mostrarAviso(extras.length >= S.MAX_EXTRAS ? `Caben hasta ${S.MAX_EXTRAS} cosas propias` : 'Ya está en la lista');
      requestAnimationFrame(() => restaurarFoco('extra-nombre'));
    },
  }, h('label', { class: 'sr-only', for: 'extra-nombre', text: 'Añadir algo que no está en el menú' }), campo,
  h('button', { type: 'submit', class: 'btn', 'data-fk': 'extra-anadir' }, icon('plus'), h('span', { class: 'btn-text', text: 'Añadir' })));
  return h('section', { class: `categoria categoria-extras ${extras.length ? '' : 'sin-extras'}`, 'data-cat': 'extras', 'aria-labelledby': 'extras-titulo' },
    h('h2', { class: 'categoria-cab' }, h('span', { class: 'categoria-toggle categoria-fija', id: 'extras-titulo' },
      h('span', { class: 'categoria-nombre' }, extras.length && hechos === extras.length ? icon('check', 'icono-mini categoria-ok') : null, 'Otras cosas'),
      extras.length ? h('span', { class: 'categoria-datos' }, h('span', { class: 'categoria-cuenta', text: `${hechos}/${extras.length}` })) : null)),
    ul, form,
    extras.length ? null : h('p', { class: 'extra-ayuda no-imprimir', text: 'Cosas fuera del menú. No suman al costo y se borran al empezar la semana siguiente.' }));
}

// Grupos de la lista: por categoría (generarLista) o por tienda, en el orden de TIENDAS_ORDEN.
const slug = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
export function gruposVista(lista, porTienda) {
  if (!porTienda) return lista;
  const m = new Map(TIENDAS_ORDEN.map((t) => [t, []]));
  for (const g of lista) for (const it of g.items) m.get(tiendaDe(it.item ?? it.id, g.cat)).push(it);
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
    // «Ya lo tengo» lleva la fila al final de la sección, a la línea plegable «En casa»: se dice dónde quedó.
    aviso: marcar && ocultar ? (tengo ? 'Marcado: ya está en casa' : 'Marcado como comprado')
      : marcar && tengo ? `${it.nombre}: al final de la sección, en «En casa»` : undefined,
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

const POLVOS_PROTEINA = new Set(['proteina_vegetal', 'bebida_proteica']);

// ¿Cuánto costaría esta semana con el menú inicial más barato que sigue? Solo si ahorra de verdad (5 % y
// $10.000 o más). Mismas reglas de salud; se calcula una vez por semana y hogar.
const MODO_MAS_BARATO = { variado: 'economico', economico: 'muy_economico' };
let cacheAhorro = { semana: null, config: null, val: null };
// «¿Muy caro?» con «No, gracias»: no vuelve hasta que cambien el menú inicial o el hogar; si hay presupuesto y
// la semana se pasa, sale igual (es cuando sirve).
const claveAhorro = (st) => `${st.semana.menuInicial ?? st.config.menuInicial}|${st.config.personas.map((p) => `${p.genero}${p.kcal}${p.anios ?? ''}`).join(',')}`;
function ahorroVisible(app, costos) {
  const a = ahorroMenu(app);
  if (!a) return null;
  const st = app.state;
  const pasa = st.config.presupuesto && costos.compra > st.config.presupuesto;
  if (!pasa && st.prefs.ahorroOculto === claveAhorro(st)) return null;
  return { ...a, ocultar: pasa ? null : () => app.commitPrefs('ahorroOculto', claveAhorro(st)) };
}
function ahorroMenu(app) {
  const st = app.state;
  // Desde el menú con que se armó esta semana; con presupuesto, al más variado que cabe.
  const base = st.semana.menuInicial ?? st.config.menuInicial;
  let modo = MODO_MAS_BARATO[base];
  if (cacheAhorro.semana === st.semana && cacheAhorro.config === st.config) return cacheAhorro.val;
  let val = null;
  try {
    const pres = st.config.presupuesto;
    if (pres) {
      const cabe = modoQueCabe(costoPorModo(st), pres);
      if (cabe && MODOS_POR_VARIEDAD.indexOf(cabe) > MODOS_POR_VARIEDAD.indexOf(base)) modo = cabe;
    }
    if (modo) {
      const otro = S.aplicarMenuInicial(S.setMenuInicial(st, modo));
      const pagar = (dias) => costosLista(generarLista(dias, st.config.personas, { dosCompras: false })).compra;
      const a = pagar(st.semana.dias); const b = pagar(otro.semana.dias);
      if (a - b >= Math.max(10000, a * 0.05)) {
        val = { modo, costo: b, ahorro: a - b, cabe: !!pres && a > pres && b <= pres, aplicar: () => app.commit((x) => S.aplicarMenuInicial(S.setMenuInicial(x, modo)), `Menú inicial: ${MODO_NOMBRE[modo]}`, { aviso: `Menú ${MODO_NOMBRE[modo]}: esta semana y las siguientes` }) };
      }
    }
  } catch { val = null; }
  cacheAhorro = { semana: st.semana, config: st.config, val };
  return val;
}

// Costo de la semana: lo que se come (la cuenta que usa la app) y lo que se paga con paquetes enteros.
function resumenCosto(c, personas, compra = 0, ahorro = null, presupuesto = null) {
  // Con presupuesto (Ajustes): si la semana cabe o cuánto se pasa.
  const pasa = presupuesto ? c.compra - presupuesto : 0;
  const porDia = personas ? c.consumo / (personas * 7) : 0;
  const fuente = PRECIOS_INFO.fuente
    ? `Precios: ${PRECIOS_INFO.fuente} (${PRECIOS_INFO.ciudad}, ${PRECIOS_INFO.semana}) con margen de tienda; polvos, semillas, panes y lácteos, a lo que pagó el hogar (Éxito, D1, Dollarcity, Mercado Libre; dic-2026).`
    : 'Precios de lo que pagó el hogar (Éxito, D1, Dollarcity, Mercado Libre; dic-2026).';
  // En el teléfono la tarjeta es una línea («$463.500 en caja») que se abre al tocarla; en pantallas anchas, abierta.
  const titulo = compra ? `Costo estimado de la ${compra === 1 ? 'primera' : 'segunda'} compra` : 'Costo estimado de la semana';
  const porPersona = personas && !compra ? c.compra / (personas * 7) : 0;
  return h('details', { class: 'costo-semana', open: costoAbierto ?? false, ontoggle: (e) => { costoAbierto = e.currentTarget.open; } },
    h('summary', { class: 'costo-resumen', 'data-fk': 'costo-resumen' },
      h('span', { class: 'costo-titulo', id: 'costo-titulo', text: titulo }),
      h('span', { class: 'costo-linea' }, h('strong', { class: 'costo-valor-corto', text: pesos(c.compra) }), ' a pagar',
        presupuesto && pasa > 0 ? h('span', { class: 'costo-pasa', text: ` · se pasa ${pesos(pasa)}` }) : null),
      h('span', { class: 'costo-ver', 'aria-hidden': 'true', text: 'Ver detalle' })),
    h('p', { class: 'costo-cifra' }, h('span', { class: 'costo-valor', text: pesos(c.compra) }),
      h('span', { class: 'costo-etiqueta', text: c.enCasa ? `a pagar, sin lo que ya tienes en casa (−${pesos(c.enCasa)})` : 'a pagar, con paquetes enteros' })),
    porPersona ? h('p', { class: 'costo-persona', text: `≈ ${pesos(porPersona)} por persona al día` }) : null,
    presupuesto ? h('p', { class: `costo-presupuesto ${pasa > 0 ? 'se-pasa' : 'cabe'}`, 'data-fk': 'costo-presupuesto' },
      pasa > 0 ? `Se pasa ≈ ${pesos(pasa)} de tu presupuesto de ${pesos(presupuesto)}.` : `Cabe en tu presupuesto de ${pesos(presupuesto)}: sobran ≈ ${pesos(-pasa)}.`) : null,
    ahorro ? h('div', { class: 'costo-ahorro', 'data-fk': 'costo-ahorro' },
      h('p', {}, ahorro.cabe ? 'Para caber: con el menú ' : '¿Muy caro? Con el menú ', h('strong', { text: MODO_NOMBRE[ahorro.modo] }), ` esta semana costaría ≈ ${pesos(ahorro.costo)} (≈ ${pesos(ahorro.ahorro)} menos), con las mismas reglas de salud.`),
      h('div', { class: 'costo-ahorro-botones' },
        btn(`Cambiar al menú ${MODO_NOMBRE[ahorro.modo]}`, { onClick: ahorro.aplicar, attrs: { 'data-fk': 'aplicar-mas-barato' } }),
        ahorro.ocultar ? btn('No, gracias', { cls: 'btn-enlace', onClick: ahorro.ocultar, attrs: { 'data-fk': 'ahorro-no' } }) : null)) : null,
    h('p', { class: 'costo-come', text: compra ? `Se come ≈ ${pesos(c.consumo)} en estos días` : `Se come ≈ ${pesos(c.consumo)} (${pesos(porDia)} por persona al día)` }),
    h('details', { class: 'costo-nota' },
      h('summary', { 'data-fk': 'costo-como', text: 'Cómo se calcula' }),
      h('p', { text: `«A pagar»: lo que pagas por paquetes enteros, sin lo que ya tienes («Ya lo tengo», «Tengo parte» y la despensa). Lo que dura varias semanas (como la creatina) cuenta solo esta semana; su nota da el precio del envase. «Otras cosas» no suman. «Se come»: lo que cuesta lo que se come esta semana (gramos × precio por gramo); lo que sobra de los paquetes queda para la siguiente. ${fuente}${c.sinPrecio.length ? ` Sin precio: ${c.sinPrecio.join(', ')}.` : ''}` })));
}

// Producto concreto (marca, presentación, tienda) donde importa: data/purchase.js, PRODUCTOS. Una línea
// («ZOI 510 g · D1 · $17.950»); en la ficha del artículo, con su detalle y el enlace a la tienda.
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function resumenProducto(id) {
  const p = PRODUCTOS[id];
  if (!p) return null;
  return [[p.marca, p.pres].filter(Boolean).join(' '), p.tienda, p.precio].filter(Boolean).join(' · ');
}

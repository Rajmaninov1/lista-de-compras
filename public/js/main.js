// Arranque y controlador de la app: estado, persistencia, deshacer, semana y vistas.

import { setExclusiones } from './data/exclusiones.js';
import { setHogarExclusiones } from './core/exclusiones.js';
import { DIAS, setModoInicial, MENUS_ID, setCenas, setRotacion, rotacionDe } from './core/menu.js';
import { setReparto } from './core/portions.js';
import { aplicarDetalles } from './ui/detalle.js';
import * as S from './core/state.js';
import {
  cargarConfig, leerJSON, cargarPrefs, cargarSemana, escribirJSON, semanaNueva, semanaSiguiente, heredarFijadas, contarFijadas, K_OBSOLETAS, K_CONFIG, K_SEMANA, K_PREFS,
  K_DESPENSA, K_GUARDADAS, cargarDespensa, cargarGuardadas, semanaGuardada, datosGuardadas,
} from './core/storage.js';
import { avanzarDespensa, cerrarSemana, conCorrecciones } from './core/despensa.js';
import { TENGO } from './data/purchase.js';
import { weekId, diaActual, proximoReinicio } from './core/week.js';
import { generarLista, reconciliar } from './core/shopping.js';
import { diaValido } from './core/compat.js';
import { h, clear, icon, claveFoco, restaurarFoco } from './ui/dom.js';
import { mostrarAviso, retirarAviso } from './ui/toast.js';
import { cerrarHoja, hojaAbierta, refrescarHoja, configurarHojas } from './ui/sheet.js';
import { renderMenu, invalidarPanel } from './ui/menu-view.js';
import { renderLista, salirModoSuper, aplicarWakeLock } from './ui/shopping-view.js';
import { renderAjustes, abrirGuardadas } from './ui/settings-view.js';
import { configurarImpresionMenu } from './ui/menu-print.js';
import { renderBienvenida } from './ui/onboarding.js';

// ── Almacenamiento ──────────────────────────────────────────────────────
function crearStore() {
  try {
    const s = window.localStorage;
    const k = '__lc_test__';
    s.setItem(k, '1'); s.removeItem(k);
    return { store: s, memoria: false };
  } catch {
    const m = new Map();
    return {
      store: { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) },
      memoria: true,
    };
  }
}

const { store, memoria } = crearStore();
let avisoGuardado = false;

const app = {
  state: null,
  historial: new S.Historial(20),
  vista: 'menu',
  dia: 'lun',
  bienvenida: false,
  lista: null,
  now: () => new Date(),
  hogar() { return this.state.config.personas; },
  dias() { return this.state.semana.dias; },
  // Semana que muestra la lista: la vigente o la próxima (§15).
  semanaVista: 'actual',
};

// Próxima semana (§15): el menú inicial del hogar con los elementos fijados de esta semana, tal como
// empezará el lunes. Solo lectura; sus casillas se guardan en semana.comprasProxima.
// Lista de compras de unos días con el hogar y la opción «Dividir en dos compras» de la configuración.
// stock: lo que hay en la despensa al empezar esa semana (core/despensa.js).
const listaDe = (dias, config, stock = null) => generarLista(dias, config.personas, { dosCompras: !!config.dosCompras, despensa: stock });
// Lo que alcanza con la despensa cuenta como «Ya lo tengo» (si no se marcó otra cosa).
const conDespensa = (lista, compras) => {
  const v = {};
  for (const g of lista) for (const it of g.items) if (it.despensa?.cubre) v[it.id] = TENGO;
  return Object.keys(v).length ? { ...v, ...compras } : compras;
};
// Despensa al empezar la próxima semana: lo de esta, cerrada con lo marcado, y lo corregido para esa.
app.despensaProxima = function despensaProxima(wid = weekId(proximoReinicio(this.now()))) {
  const { semana, despensa } = this.state;
  const items = cerrarSemana(this.lista, semana.compras, semana.parte, despensa.items);
  return conCorrecciones(items, despensa.proxima?.weekId === wid ? despensa.proxima.items : null);
};
let cacheProxima = null;
app.proxima = function proxima() {
  const wid = weekId(proximoReinicio(this.now()));
  const { semana, config, despensa } = this.state;
  if (cacheProxima && cacheProxima.semana === semana && cacheProxima.config === config && cacheProxima.despensa === despensa && cacheProxima.wid === wid) return cacheProxima.datos;
  // La próxima semana con su propia rotación: no repite los días de esta.
  const s = heredarFijadas(semanaNueva(wid, config.menuInicial, rotacionDe(wid)), semana);
  const stock = this.despensaProxima(wid);
  const lista = listaDe(s.dias, config, stock);
  const bolsa = semana.comprasProxima?.weekId === wid ? semana.comprasProxima : null;
  const r = reconciliar(lista, bolsa?.compras ?? {}, []);
  const datos = { weekId: wid, dias: s.dias, lista, stock, compras: conDespensa(lista, r.compras), cambiados: r.cambiados, extras: bolsa?.extras ?? [], parte: bolsa?.parte ?? {} };
  cacheProxima = { semana, config, despensa, wid, datos };
  return datos;
};

// Datos de la semana elegida para la lista.
app.semanaElegida = function semanaElegida() {
  if (this.semanaVista === 'proxima') return { proxima: true, ...this.proxima() };
  const { weekId: wid, dias, compras, cambiados, extras, parte } = this.state.semana;
  return { proxima: false, weekId: wid, dias, lista: this.lista, stock: this.state.despensa.items, compras: conDespensa(this.lista, compras), cambiados, extras: extras ?? [], parte: parte ?? {} };
};

app.elegirSemana = function elegirSemana(v) {
  this.semanaVista = v === 'proxima' ? 'proxima' : 'actual';
  render();
};
window.__lcApp = app; // solo para depurar desde la consola
configurarHojas(app);
configurarImpresionMenu(app);

// Exclusiones del hogar y hogar con el que se repara el menú inicial (core/exclusiones.js).
// wid: la semana en curso (su rotación del menú inicial, core/menu.js).
function fijarContexto(config, wid = app.state?.semana.weekId) {
  setRotacion(rotacionDe(wid));
  setExclusiones(config.exclusiones);
  setCenas(config.cenas);
  setHogarExclusiones(config.personas);
}

function cargarTodo() {
  for (const k of K_OBSOLETAS) { try { store.removeItem(k); } catch { /* almacenamiento no disponible */ } }
  const { config, existia } = cargarConfig(store);
  const prefs = cargarPrefs(store);
  const wid = weekId(app.now());
  setModoInicial(config.menuInicial);
  setReparto(config.reparto);
  fijarContexto(config, wid);
  // La despensa pasa a esta semana con lo que dejó la semana guardada (antes de que cargarSemana la reemplace).
  const desp0 = cargarDespensa(store);
  const despensa = avanzarDespensa(desp0, semanaGuardada(store, config.menuInicial), wid, (dias, stock) => listaDe(dias, config, stock));
  if (despensa !== desp0) escribirJSON(store, K_DESPENSA, despensa);
  const semana = cargarSemana(store, wid, config.menuInicial);
  if (existia && !prefs.bienvenidaVista) prefs.bienvenidaVista = true;
  app.state = { config, semana, prefs, despensa, guardadas: cargarGuardadas(store) };
  if (semana.menus !== MENUS_ID) {
    const r = S.migrarMenus(app.state);
    app.state = r.state;
    escribirJSON(store, K_SEMANA, app.state.semana);
  }
  app.bienvenida = !prefs.bienvenidaVista && !existia;
  recalcularLista();
}

function recalcularLista() {
  setReparto(app.state.config.reparto);
  fijarContexto(app.state.config);
  app.lista = listaDe(app.state.semana.dias, app.state.config, app.state.despensa.items);
  // Casillas que vienen de la lista de la próxima semana: se comparan con la lista ya calculada.
  app.state = S.conciliarCompras(app.state, app.lista);
}

// Devuelve true la primera vez que no se puede guardar: quien llama muestra el aviso (así no lo tapa otro).
const AVISO_SIN_GUARDAR = 'Este navegador no deja guardar. Los cambios se perderán al cerrar la página.';

function persistir() {
  verificarSemana({ silencioso: true });
  const ok = [
    escribirJSON(store, K_CONFIG, app.state.config),
    escribirJSON(store, K_SEMANA, app.state.semana),
    escribirJSON(store, K_PREFS, app.state.prefs),
    escribirJSON(store, K_DESPENSA, app.state.despensa),
    escribirJSON(store, K_GUARDADAS, datosGuardadas(app.state.guardadas)),
  ].every(Boolean);
  if ((!ok || memoria) && !avisoGuardado) {
    avisoGuardado = true;
    return true;
  }
  return false;
}

// ── Acciones ────────────────────────────────────────────────────────────
// fn: (state) => state. opts: { aviso: string | (prev, next) => string, sinPila }
app.commit = function commit(fn, etiqueta, opts = {}) {
  const prev = this.state;
  let next = fn(prev);
  if (next === prev) return null;
  // Lista de compras y casillas (§8.5)
  const lista = listaDe(next.semana.dias, next.config, next.despensa.items);
  next = S.conciliarCompras(next, lista);
  let entryId = null;
  if (!opts.sinPila) entryId = this.historial.push(opts.prevPila || prev, etiqueta);
  retirarAviso();
  this.state = next;
  this.lista = lista;
  const sinGuardar = persistir();
  if (prev.config !== next.config || prev.semana.dias !== next.semana.dias) invalidarPanel();
  render();
  const texto = sinGuardar ? AVISO_SIN_GUARDAR : typeof opts.aviso === 'function' ? opts.aviso(prev, next) : opts.aviso;
  if (texto) {
    const accion = sinGuardar ? null : typeof opts.accion === 'function' ? opts.accion(prev, next) : opts.accion;
    mostrarAviso(texto, {
      ...(entryId ? { entryId, esCima: () => this.historial.cima?.id === entryId, deshacer: () => this.deshacer() } : {}),
      ...(accion ? { accion } : {}),
    });
  }
  return entryId;
};

app.commitPrefs = function commitPrefs(k, v) {
  this.state = S.setPref(this.state, k, v);
  escribirJSON(store, K_PREFS, this.state.prefs);
  render();
};

// desde: marca del alcance (editor). hasta: deshacer todas las entradas con id ≥ hasta.
app.deshacer = function deshacer({ desde = 0, hasta = null, silencioso = false } = {}) {
  const r = hasta !== null ? this.historial.deshacerHasta(this.state, hasta) : this.historial.deshacer(this.state, desde);
  if (!r) return false;
  retirarAviso();
  this.state = r.state;
  recalcularLista();
  const sinGuardar = persistir();
  invalidarPanel();
  render();
  if (sinGuardar) mostrarAviso(AVISO_SIN_GUARDAR);
  else if (!silencioso) mostrarAviso(`Deshecho: ${r.etiqueta}`);
  return true;
};

app.irA = function irA(vista, { dia } = {}) {
  if (vista !== this.vista) history.pushState(null, '', urlDe(vista));
  mostrarVista(vista, dia);
};

// La sección va en la dirección (#lista, #ajustes; el menú, sin nada): sobrevive a recargar y «Atrás» vuelve a ella.
const VISTAS = ['menu', 'lista', 'ajustes'];
const urlDe = (vista) => `${location.pathname}${location.search}${vista === 'menu' ? '' : `#${vista}`}`;
const vistaDeUrl = () => (location.hash ? VISTAS.find((v) => `#${v}` === location.hash) : 'menu');

function mostrarVista(vista, dia) {
  if (vista !== 'lista' && app.state.prefs.modoSuper) salirModoSuper(app);
  if (dia) app.dia = dia;
  app.vista = vista;
  window.scrollTo(0, 0);
  render();
  const hdr = document.querySelector(`#vista-${vista} h1, #vista-${vista} h2`);
  restaurarFoco(null, document, hdr);
}

app.render = () => render();

app.pendientes = function pendientes() {
  return DIAS.filter((d) => !diaValido(this.state.semana.dias[d], d, this.hogar()));
};

app.restablecerTodo = function restablecerTodo() {
  for (const k of [K_CONFIG, K_SEMANA, K_PREFS, K_DESPENSA, K_GUARDADAS]) { try { store.removeItem(k); } catch { /* sin almacenamiento */ } }
  this.historial.vaciar();
  retirarAviso();
  cargarTodo();
  this.dia = diaActual(this.now());
  // La hoja que confirma se está cerrando con history.back(): la dirección se ajusta después.
  setTimeout(() => { if (this.vista === 'menu') history.replaceState(null, '', urlDe('menu')); }, 100);
  this.vista = 'menu';
  invalidarPanel();
  render();
};

// ── Semana (§9) ─────────────────────────────────────────────────────────
function verificarSemana({ silencioso = false } = {}) {
  if (!app.state) return false;
  const wid = weekId(app.now());
  if (app.state.semana.weekId === wid) return false;
  // La semana nueva conserva los elementos fijados (los restablecimientos no pasan por aquí). La despensa
  // suma lo comprado y resta lo que pidió el menú de la semana que termina.
  // Si otra pestaña ya pasó a la semana nueva (y quizá se marcó algo en ella) mientras esta estaba dormida,
  // se toma lo guardado en vez de rehacer el paso con lo que esta tiene en memoria, que lo pisaría.
  // Si no, se parte de la memoria (si guardar falló, lo guardado puede estar atrasado).
  if (leerJSON(store, K_SEMANA).valor?.weekId === wid) cargarTodo();
  else {
    const { config } = app.state;
    const despensa = avanzarDespensa(app.state.despensa, app.state.semana, wid, (dias, stock) => listaDe(dias, config, stock));
    setRotacion(rotacionDe(wid)); // la semana nueva arranca con su rotación
    app.state = { ...app.state, despensa, semana: semanaSiguiente(wid, config.menuInicial, app.state.semana) };
  }
  app.semanaVista = 'actual';
  const fijados = contarFijadas(app.state.semana);
  app.historial.vaciar();
  recalcularLista();
  escribirJSON(store, K_SEMANA, app.state.semana);
  escribirJSON(store, K_DESPENSA, app.state.despensa);
  app.dia = diaActual(app.now());
  if (hojaAbierta()) cerrarHoja({ foco: false });
  retirarAviso();
  invalidarPanel();
  if (!silencioso) {
    render();
    restaurarFoco(null, document, document.querySelector('main h1'));
    mostrarAviso(fijados
      ? `Nueva semana: el menú y la lista se reiniciaron. Se conservaron ${fijados} ${fijados === 1 ? 'elemento fijado' : 'elementos fijados'}`
      : 'Nueva semana: el menú y la lista se reiniciaron',
    app.state.guardadas.length ? { accion: { texto: 'Usar una guardada', fn: () => abrirGuardadas(app) } } : {});
  }
  return true;
}
app.verificarSemana = verificarSemana;

// ── Render ──────────────────────────────────────────────────────────────
function render() {
  aplicarDetalles(app.state.prefs.detalles);
  setModoInicial(app.state.config.menuInicial);
  setReparto(app.state.config.reparto);
  fijarContexto(app.state.config);
  const fk = claveFoco();
  const root = document.getElementById('app');
  const nav = document.getElementById('nav');
  const barra = document.getElementById('barra');
  document.body.classList.toggle('modo-super', !!app.state.prefs.modoSuper && app.vista === 'lista');
  document.body.classList.toggle('en-bienvenida', app.bienvenida);
  if (app.bienvenida) {
    clear(root);
    // Sin la navegación inferior, pero con la misma barra de arriba (título y deshacer).
    nav.hidden = true; barra.hidden = false;
    renderBarra(barra);
    medirBarra();
    root.append(renderBienvenida(app, () => {
      if (hojaAbierta()) cerrarHoja({ foco: false });
      app.bienvenida = false;
      window.scrollTo(0, 0);
      app.commitPrefs('bienvenidaVista', true);
      restaurarFoco(null, document, document.querySelector('main h1'));
    }));
    if (hojaAbierta()) refrescarHoja();
    restaurarFoco(fk, document);
    return;
  }
  nav.hidden = !!app.state.prefs.modoSuper && app.vista === 'lista';
  barra.hidden = nav.hidden; // solo el modo supermercado la cambia por su franja
  renderNav(nav);
  clear(root);
  // La vista puede dejar sus botones para la barra (la lista, en el teléfono): se arma antes que la barra.
  app.barraAcciones = null;
  const sec = h('section', { id: `vista-${app.vista}`, class: `vista vista-${app.vista}` });
  if (app.vista === 'menu') renderMenu(app, sec);
  else if (app.vista === 'lista') renderLista(app, sec);
  else renderAjustes(app, sec);
  root.append(sec);
  renderBarra(barra);
  medirBarra();
  if (hojaAbierta()) refrescarHoja();
  restaurarFoco(fk, document);
}

export function botonDeshacerGlobal(extraCls = '') {
  const c = app.historial.cima;
  return h('button', {
    type: 'button', class: `btn btn-icono btn-deshacer ${extraCls}`.trim(), 'data-fk': `deshacer-global${extraCls}`,
    disabled: !c, 'aria-label': c ? `Deshacer: ${c.etiqueta}` : 'Deshacer', title: c ? `Deshacer: ${c.etiqueta}` : 'Nada que deshacer',
    onclick: () => app.deshacer(),
  }, icon('undo'));
}
app.botonDeshacerGlobal = botonDeshacerGlobal;

// Barra de arriba. En el teléfono y la tableta dice en qué pestaña se está (la pestaña no repite su título)
// y lleva los botones de la lista; en el escritorio, la navegación ya lo dice: queda el nombre de la app.
const TITULO_VISTA = { menu: 'Menú', lista: 'Lista de compras', ajustes: 'Ajustes' };
function renderBarra(barra) {
  clear(barra);
  barra.append(
    h('span', { class: 'barra-titulo' },
      app.bienvenida ? h('span', { text: 'Menú y lista de compras' }) : [
        h('span', { class: 'barra-titulo-app', text: 'Menú y lista de compras' }),
        h('span', { class: 'barra-titulo-vista', 'aria-hidden': 'true', text: TITULO_VISTA[app.vista] })]),
    h('span', { class: 'barra-acciones' }, app.barraAcciones, botonDeshacerGlobal()));
}
// Al cruzar el ancho del escritorio, los botones de la lista cambian de sitio.
matchMedia('(min-width: 1024px)').addEventListener('change', () => { if (!app.bienvenida) render(); });

// La franja de la lista se fija justo debajo de la barra, que crece si el título ocupa dos líneas.
function medirBarra() {
  document.documentElement.style.setProperty('--barra-h', `${document.getElementById('barra').offsetHeight}px`);
}
window.addEventListener('resize', medirBarra);

function renderNav(nav) {
  clear(nav);
  const item = (id, label, ic) => h('button', {
    type: 'button', class: 'nav-item', 'data-fk': `nav-${id}`, 'aria-current': app.vista === id ? 'page' : undefined,
    onclick: () => app.irA(id),
  }, icon(ic), h('span', { text: label }));
  nav.append(item('menu', 'Menú', 'plate'), item('lista', 'Lista', 'list'), item('ajustes', 'Ajustes', 'gear'));
}

// ── Eventos globales ────────────────────────────────────────────────────
function onStorage(e) {
  // Otra pestaña cambió algo (también las preferencias: si no, esta las sobrescribiría al guardar).
  if (![K_CONFIG, K_SEMANA, K_PREFS, K_DESPENSA, K_GUARDADAS].includes(e.key) && e.key !== null) return;
  app.historial.vaciar();
  if (hojaAbierta()) cerrarHoja({ foco: false });
  retirarAviso();
  cargarTodo();
  invalidarPanel();
  render();
  restaurarFoco(null, document, document.querySelector('main h1'));
}

function onKeydown(e) {
  if (!(e.key === 'z' || e.key === 'Z') || !(e.ctrlKey || e.metaKey) || e.shiftKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  e.preventDefault();
  const hoja = hojaAbierta();
  if (hoja) {
    if (hoja.deshacer) hoja.deshacer();
  } else app.deshacer();
}

// ── Sin conexión e instalación (sw.js, manifest.webmanifest) ────────────
// El service worker guarda los archivos del sitio: la app abre sin señal. Solo con https o en local.
function prepararSinConexion() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || local)) {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* sin service worker: la app funciona igual con conexión */ });
  }
  // Chrome y Edge ofrecen instalar: se guarda el aviso para el botón de Ajustes.
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.instalar = e; if (app.vista === 'ajustes') render(); });
  window.addEventListener('appinstalled', () => { app.instalar = null; if (app.vista === 'ajustes') render(); });
}
app.instalar = null;
app.instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function iniciar() {
  prepararSinConexion();
  cargarTodo();
  app.dia = diaActual(app.now());
  // Sábado y domingo son días de compras para la semana que viene: la lista muestra la próxima.
  if (app.dia === 'sab' || app.dia === 'dom') app.semanaVista = 'proxima';
  if (!app.bienvenida) app.vista = vistaDeUrl() ?? 'menu';
  if (app.state.prefs.modoSuper && app.vista !== 'lista') { app.vista = 'lista'; history.replaceState(null, '', urlDe('lista')); }
  render();
  if (app.state.prefs.modoSuper) aplicarWakeLock(app);
  window.addEventListener('popstate', () => {
    const v = vistaDeUrl();
    if (v && v !== app.vista && !app.bienvenida) mostrarVista(v);
  });
  window.addEventListener('storage', onStorage);
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { verificarSemana(); if (app.state.prefs.modoSuper && app.vista === 'lista') aplicarWakeLock(app); }
  });
  window.addEventListener('pageshow', () => verificarSemana());
  window.addEventListener('focus', () => verificarSemana());
  setInterval(() => verificarSemana(), 60000);
  document.addEventListener('lc:foco-perdido', () => {
    restaurarFoco(null, document, document.querySelector('[data-fk="insignia-dia"]') || document.querySelector('main h1'));
  });
}

iniciar();

export { app };

// Estado de la app y reductores puros (§7, §9, S9). Cada reductor devuelve un estado nuevo.
// state = { config: { version, personas }, semana: {...lc:semana}, prefs: {...lc:prefs} }

import { validarExclusiones, setExclusiones as fijarExclusiones } from '../data/exclusiones.js';
import { repararDia, ajustarCena, conTipoPreferido } from './exclusiones.js';
import { DIAS, seleccionDe, aplicarCambio, cloneDay, ranurasDe, diaInicial, MENUS_ID, tipoCena, validarCenas, setCenas as fijarCenas } from './menu.js';
import { validarReparto } from './portions.js';
import { diaValido } from './compat.js';
import { MAX_PERSONAS, nuevoId, validarPerfil, PERFIL_VACIO } from './household.js';
import { EDADES, EDAD_DEFECTO } from '../data/targets.js';
import { semanaNueva, MAX_GUARDADAS, LARGO_NOMBRE_GUARDADA, validarPresupuesto } from './storage.js';
import { reconciliar } from './shopping.js';

const cloneSemana = (s) => ({
  ...s,
  dias: { ...s.dias },
  fijadas: Object.fromEntries(DIAS.map((d) => [d, [...(s.fijadas[d] || [])]])),
  descartadas: [...s.descartadas],
  compras: { ...s.compras },
  cambiados: [...s.cambiados],
  extras: (s.extras ?? []).map((x) => ({ ...x })),
  parte: { ...(s.parte ?? {}) },
  comprasProxima: s.comprasProxima ? {
    weekId: s.comprasProxima.weekId, compras: { ...s.comprasProxima.compras },
    extras: (s.comprasProxima.extras ?? []).map((x) => ({ ...x })), parte: { ...(s.comprasProxima.parte ?? {}) },
  } : null,
});

const conSemana = (state, f) => {
  const semana = cloneSemana(state.semana);
  f(semana);
  return { ...state, semana };
};

const claveRanura = (comida, ranura) => (ranura === 'plato' ? 'almuerzo.plato' : `${comida}.${ranura}`);

// Aplica un cambio a un día y ajusta los pines (S9).
function aplicar(semana, dia, cambio, fijar) {
  const antes = semana.dias[dia];
  semana.dias[dia] = aplicarCambio(antes, cambio);
  let pines = semana.fijadas[dia];
  if (cambio.ranura === 'plato') {
    // Todo cambio de plato quita los pines de las ranuras del plato anterior.
    pines = pines.filter((k) => !k.startsWith('almuerzo.') || k === 'almuerzo.plato');
  }
  if (cambio.comida === 'cena' && cambio.ranura === 'tipo') pines = pines.filter((k) => !k.startsWith('cena.') || k === 'cena.tipo');
  if (fijar) {
    const k = claveRanura(cambio.comida, cambio.ranura);
    if (!pines.includes(k)) pines = [...pines, k];
  }
  semana.fijadas[dia] = pines;
}

// Elección manual en el editor o solución de §7: aplica y fija la ranura.
export function elegir(state, dia, cambio) {
  return conSemana(state, (s) => aplicar(s, dia, cambio, true));
}

// Tipo de cena elegido en el editor: aplica y fija el tipo, y ajusta sus opciones al hogar (ajustarCena).
export function elegirTipoCena(state, dia, tipo) {
  const st = elegir(state, dia, { comida: 'cena', ranura: 'tipo', opcion: tipo });
  return conSemana(st, (s) => { s.dias[dia] = ajustarCena(s.dias[dia], dia, state.config.personas); });
}

// Cambio del panel de mejoras: aplica sin fijar.
export function aplicarAutomatico(state, dia, cambio) {
  return conSemana(state, (s) => aplicar(s, dia, cambio, false));
}

// Resultado de «Optimizar día»: aplica la secuencia sin fijar.
export function aplicarOptimizacion(state, dia, cambios) {
  return conSemana(state, (s) => { for (const c of cambios) aplicar(s, dia, c, false); });
}

export function alternarPin(state, dia, comida, ranura) {
  const k = claveRanura(comida, ranura);
  return conSemana(state, (s) => {
    const p = s.fijadas[dia];
    s.fijadas[dia] = p.includes(k) ? p.filter((x) => x !== k) : [...p, k];
  });
}

export function restaurarDia(state, dia) {
  return conSemana(state, (s) => { s.dias[dia] = diaInicial(dia, state.config.menuInicial); s.fijadas[dia] = []; });
}

export function copiarA(state, dia, destinos) {
  return conSemana(state, (s) => {
    for (const d of destinos) {
      if (d === dia) continue;
      s.dias[d] = cloneDay(s.dias[dia]);
      s.fijadas[d] = [...s.fijadas[dia]];
    }
  });
}

export function descartar(state, clave) {
  return conSemana(state, (s) => { if (!s.descartadas.includes(clave)) s.descartadas.push(clave); });
}

export function marcar(state, itemId, mostrada) {
  return conSemana(state, (s) => {
    s.compras[itemId] = mostrada;
    s.cambiados = s.cambiados.filter((x) => x !== itemId);
  });
}

export function desmarcar(state, itemId) {
  return conSemana(state, (s) => { delete s.compras[itemId]; });
}

// Desmarcar todo: casillas, «Ya lo tengo», «Tengo parte» y las cosas propias marcadas (que se quedan en la lista).
const vaciarBolsa = (b) => { b.compras = {}; b.parte = {}; b.extras = (b.extras ?? []).map((x) => ({ ...x, hecho: false })); };
export function desmarcarTodo(state) {
  return conSemana(state, (s) => { vaciarBolsa(s); s.cambiados = []; });
}

// Lista de la próxima semana (§15): las casillas se guardan aparte, con su semana.
export const bolsaVacia = (wid) => ({ weekId: wid, compras: {}, extras: [], parte: {} });
export function marcarProxima(state, wid, itemId, mostrada) {
  return conSemana(state, (s) => {
    if (s.comprasProxima?.weekId !== wid) s.comprasProxima = bolsaVacia(wid);
    s.comprasProxima.compras[itemId] = mostrada;
  });
}

// Cosas propias y «Tengo parte», en la semana vigente (wid = null) o en la próxima (wid de esa semana).
const conBolsa = (state, wid, f) => conSemana(state, (s) => {
  if (!wid) { f(s); return; }
  if (s.comprasProxima?.weekId !== wid) s.comprasProxima = bolsaVacia(wid);
  f(s.comprasProxima);
});
export const MAX_EXTRAS = 40;
export const LARGO_EXTRA = 60;
export function agregarExtra(state, wid, nombre) {
  const n = String(nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, LARGO_EXTRA);
  const b = wid ? state.semana.comprasProxima?.weekId === wid ? state.semana.comprasProxima : bolsaVacia(wid) : state.semana;
  const extras = b.extras ?? [];
  if (!n || extras.length >= MAX_EXTRAS || extras.some((x) => x.nombre.toLowerCase() === n.toLowerCase())) return state;
  const id = `x${extras.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0) + 1}`;
  return conBolsa(state, wid, (bb) => { bb.extras.push({ id, nombre: n, hecho: false }); });
}
export function quitarExtra(state, wid, id) {
  return conBolsa(state, wid, (b) => { b.extras = b.extras.filter((x) => x.id !== id); });
}
export function marcarExtra(state, wid, id, hecho) {
  return conBolsa(state, wid, (b) => { b.extras = b.extras.map((x) => (x.id === id ? { ...x, hecho: !!hecho } : x)); });
}
// k: envases o unidades que ya hay en casa (0 lo quita).
export function setParte(state, wid, itemId, k) {
  return conBolsa(state, wid, (b) => { if (k > 0) b.parte[itemId] = k; else delete b.parte[itemId]; });
}
// Despensa: lo que hay en casa (g de compra) al empezar esta semana (wid = null) o la próxima (wid de esa semana).
export function setDespensa(state, wid, itemId, g) {
  const d = state.despensa;
  const v = Math.max(0, Math.round(g * 10) / 10);
  if (!wid) {
    const items = { ...d.items };
    if (v > 0) items[itemId] = v; else delete items[itemId];
    return { ...state, despensa: { ...d, items } };
  }
  const prev = d.proxima?.weekId === wid ? d.proxima.items : {};
  return { ...state, despensa: { ...d, proxima: { weekId: wid, items: { ...prev, [itemId]: v } } } };
}

// Semanas guardadas: el menú de los 7 días con un nombre, para volver a usarlo otra semana.
export function guardarSemana(state, nombre) {
  const n = String(nombre ?? '').replace(/\s+/g, ' ').trim().slice(0, LARGO_NOMBRE_GUARDADA);
  const gs = state.guardadas ?? [];
  if (!n || gs.length >= MAX_GUARDADAS) return state;
  const id = `g${gs.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0) + 1}`;
  const dias = Object.fromEntries(DIAS.map((d) => [d, cloneDay(state.semana.dias[d])]));
  return { ...state, guardadas: [{ id, nombre: n, weekId: state.semana.weekId, dias }, ...gs] };
}
export function quitarGuardada(state, id) {
  return { ...state, guardadas: (state.guardadas ?? []).filter((g) => g.id !== id) };
}
// Usa una semana guardada en esta semana: cada día queda como se guardó (con lo que el hogar no come
// cambiado, como en el menú inicial). Los fijados y descartes se quitan; las casillas de la lista se concilian.
export function usarGuardada(state, id) {
  const g = (state.guardadas ?? []).find((x) => x.id === id);
  if (!g) return state;
  return conSemana(state, (s) => {
    for (const d of DIAS) s.dias[d] = repararDia(cloneDay(g.dias[d]), d, state.config.personas);
    s.fijadas = Object.fromEntries(DIAS.map((d) => [d, []]));
    s.descartadas = [];
  });
}

export function setPresupuesto(state, v) {
  return { ...state, config: { ...state.config, presupuesto: validarPresupuesto(v) } };
}

export function setDosCompras(state, v) {
  return { ...state, config: { ...state.config, dosCompras: !!v } };
}

export function desmarcarProxima(state, wid, itemId) {
  if (state.semana.comprasProxima?.weekId !== wid) return state;
  return conSemana(state, (s) => { delete s.comprasProxima.compras[itemId]; });
}

export function desmarcarTodoProxima(state) {
  if (!state.semana.comprasProxima) return state;
  return conSemana(state, (s) => { vaciarBolsa(s.comprasProxima); });
}

export function setCompras(state, compras, cambiados) {
  return conSemana(state, (s) => { s.compras = compras; s.cambiados = cambiados; });
}

// Casillas conciliadas con la lista vigente (§8.5); el mismo estado si nada cambia.
export function conciliarCompras(state, lista) {
  const { compras, cambiados } = state.semana;
  const r = reconciliar(lista, compras, cambiados);
  const igual = JSON.stringify(r.compras) === JSON.stringify(compras) && r.cambiados.join() === cambiados.join();
  return igual ? state : setCompras(state, r.compras, r.cambiados);
}

export function restablecerSemana(state) {
  // Las casillas de la lista de la próxima semana no son de esta semana: se conservan. Las cosas propias
  // también, desmarcadas («desmarca la lista», no la borra).
  const extras = (state.semana.extras ?? []).map((x) => ({ ...x, hecho: false }));
  return { ...state, semana: { ...semanaNueva(state.semana.weekId, state.config.menuInicial), extras, comprasProxima: state.semana.comprasProxima } };
}

// ── Hogar ───────────────────────────────────────────────────────────────
const conPersonas = (state, f) => ({ ...state, config: { ...state.config, personas: f(state.config.personas.map((p) => ({ ...p }))) } });

export function actualizarPersona(state, id, campos) {
  // El perfil se vuelve a validar: la edad en años fija el grupo de edad, y cambiar de género o de edad
  // puede retirar el embarazo o el objetivo de peso.
  return conPersonas(state, (ps) => ps.map((p) => {
    if (p.id !== id) return p;
    const q = { ...p, ...campos, revisar: false };
    return { ...q, ...validarPerfil(q, q.genero) };
  }));
}

export function anadirPersona(state) {
  return conPersonas(state, (ps) => {
    if (ps.length >= MAX_PERSONAS) return ps;
    const u = ps[ps.length - 1];
    return [...ps, { id: nuevoId(), nombre: '', genero: u.genero, kcal: u.kcal, suplementos: u.suplementos, revisar: false, ...PERFIL_VACIO, edad: EDADES.includes(u.edad) ? u.edad : EDAD_DEFECTO }];
  });
}

// Copia de una persona (todos sus datos), justo después de ella. nuevo: id de la copia.
export function duplicarPersona(state, id, nuevo = nuevoId()) {
  return conPersonas(state, (ps) => {
    const i = ps.findIndex((p) => p.id === id);
    if (i < 0 || ps.length >= MAX_PERSONAS) return ps;
    const p = ps[i];
    const copia = { ...p, id: nuevo, nombre: p.nombre ? `${p.nombre} (copia)` : '', fuera: Object.fromEntries(Object.entries(p.fuera || {}).map(([c, d]) => [c, [...d]])) };
    return [...ps.slice(0, i + 1), copia, ...ps.slice(i + 1)];
  });
}

export function quitarPersona(state, id) {
  return conPersonas(state, (ps) => (ps.length <= 1 ? ps : ps.filter((p) => p.id !== id)));
}

// ── Menú inicial (§14.3) ────────────────────────────────────────────────
export function setMenuInicial(state, modo) {
  return { ...state, config: { ...state.config, menuInicial: modo } };
}

// Reparto de las kcal del día entre desayuno, almuerzo y cena (fracciones que suman 1).
export function setReparto(state, reparto) {
  return { ...state, config: { ...state.config, reparto: validarReparto(reparto) } };
}

// Alimentos que el hogar no come. Los días de la semana que los llevan se reparan (core/exclusiones.js):
// las ranuras cambiadas pierden su pin.
const valorPin = (day, k) => { const [c, r] = k.split('.'); return r === 'plato' ? day.almuerzo.plato : r === 'tipo' ? tipoCena(day) : seleccionDe(c, day)[r]; };
export function setExclusiones(state, lista) {
  const exclusiones = validarExclusiones(lista);
  fijarExclusiones(exclusiones);
  // Sin suplementos para todo el hogar: nadie usa creatina.
  const personas = exclusiones.includes('suplementos') ? state.config.personas.map((p) => (p.suplementos ? { ...p, suplementos: false } : p)) : state.config.personas;
  const config = { ...state.config, exclusiones, personas };
  return conSemana({ ...state, config }, (s) => {
    for (const d of DIAS) {
      const nuevo = repararDia(s.dias[d], d, config.personas);
      if (nuevo === s.dias[d]) continue;
      const viejo = s.dias[d];
      s.fijadas[d] = (s.fijadas[d] || []).filter((k) => valorPin(nuevo, k) === valorPin(viejo, k));
      s.dias[d] = nuevo;
    }
  });
}

// Cenas que prefiere el hogar: cambia el tipo de cena de los días de esta semana sin pines en la cena
// (lo elegido a mano se respeta) y la ajusta; con exclusiones, el día se repara después.
export function setCenas(state, v) {
  const cenas = validarCenas(v);
  fijarCenas(cenas);
  const config = { ...state.config, cenas };
  return conSemana({ ...state, config }, (s) => {
    for (const d of DIAS) {
      if ((s.fijadas[d] || []).some((k) => k.startsWith('cena.'))) continue;
      let nuevo = conTipoPreferido(s.dias[d], d, config.personas);
      if (nuevo === s.dias[d]) continue;
      if (config.exclusiones?.length) nuevo = repararDia(nuevo, d, config.personas);
      s.dias[d] = nuevo;
    }
  });
}

// ¿Hay algo que aplicar a esta semana? (botón permanente y botón del aviso)
export const puedeAplicarMenu = (state) => state.semana.menuInicial !== state.config.menuInicial;

// Pone en `cand` las opciones de `nuevo` en las ranuras del desayuno y la cena sin fijar que aún
// tienen un valor «viejo» (eraVieja(comida, ranura)) y que cambian. Devuelve si cambió alguna.
function renovarDesayunoCena(cand, actual, nuevo, pines, eraVieja) {
  let cambia = false;
  for (const c of ['desayuno', 'cena']) {
    // Otro tipo de cena (la salada la eligió el hogar): no se mezclan sus ranuras con las del tazón.
    if (c === 'cena' && tipoCena(cand) !== tipoCena(nuevo)) continue;
    for (const r of Object.keys(cand[c])) {
      if (pines.includes(`${c}.${r}`) || nuevo[c][r] === actual[c][r] || !eraVieja(c, r)) continue;
      cand[c][r] = nuevo[c][r];
      cambia = true;
    }
  }
  return cambia;
}

// Cálculo de «Aplicar a esta semana»: solo desayuno y cena, solo ranuras sin pin que conservan
// el valor del modo anterior; atómico por día (un día solo cambia si queda válido).
export function planMenuInicial(state) {
  const de = state.semana.menuInicial;
  const a = state.config.menuInicial;
  const hogar = state.config.personas;
  const dias = {};
  let saltados = 0;
  for (const d of DIAS) {
    const actual = state.semana.dias[d];
    const viejo = diaInicial(d, de);
    const nuevo = diaInicial(d, a);
    const pines = state.semana.fijadas[d] || [];
    const cand = cloneDay(actual);
    let cambia = renovarDesayunoCena(cand, actual, nuevo, pines, (c, r) => actual[c][r] === viejo[c][r]);
    // Almuerzo (menús fijos): si no se tocó (igual al del menú viejo) y no tiene pines, se cambia
    // entero, plato incluido; si no, solo las ranuras sin pin que conservan el valor viejo.
    let final = cand;
    const almuerzoIntacto = JSON.stringify(actual.almuerzo) === JSON.stringify(viejo.almuerzo)
      && !pines.some((k) => k.startsWith('almuerzo.'));
    if (almuerzoIntacto && JSON.stringify(nuevo.almuerzo) !== JSON.stringify(actual.almuerzo)) {
      final = { ...cand, almuerzo: { plato: nuevo.almuerzo.plato, ranuras: { ...nuevo.almuerzo.ranuras } } };
      cambia = true;
    } else if (actual.almuerzo.plato === viejo.almuerzo.plato && nuevo.almuerzo.plato === actual.almuerzo.plato
      && !pines.includes('almuerzo.plato')) {
      for (const [r, v] of Object.entries(nuevo.almuerzo.ranuras)) {
        if (pines.includes(`almuerzo.${r}`) || actual.almuerzo.ranuras[r] !== viejo.almuerzo.ranuras[r] || v === actual.almuerzo.ranuras[r]) continue;
        final = aplicarCambio(final, { comida: 'almuerzo', ranura: r, opcion: v });
        cambia = true;
      }
    }
    if (cambia && diaValido(final, d, hogar)) dias[d] = final;
    else { dias[d] = actual; if (cambia) saltados += 1; }
  }
  return { dias, saltados };
}

export function aplicarMenuInicial(state) {
  const { dias } = planMenuInicial(state);
  return conSemana(state, (s) => { s.dias = dias; s.menuInicial = state.config.menuInicial; });
}

// Menús regenerados (nuevos precios o reglas): la semana en curso se deja como está, para no
// cambiar lo que el hogar ya compró o cocinó; los menús nuevos llegan con la próxima semana.
export function migrarMenus(state) {
  if (state.semana.menus === MENUS_ID) return { state, cambiados: 0 };
  return { state: conSemana(state, (s) => { s.menus = MENUS_ID; }), cambiados: 0 };
}

// Importación desde texto (core/config-share.js, ya validada). partes: { menu, hogar, ajustes, prefs }.
// El menú reemplaza las elecciones, los fijados y los descartes de la semana vigente; las casillas de
// la lista de este dispositivo se conservan (la lista se concilia al guardar).
export function importarTexto(state, datos, partes) {
  let config = state.config;
  if (partes.hogar) config = { ...config, personas: datos.config.personas };
  if (partes.ajustes) {
    config = { ...config, menuInicial: datos.config.menuInicial, reparto: datos.config.reparto, exclusiones: datos.config.exclusiones };
    if (typeof datos.config.dosCompras === 'boolean') config.dosCompras = datos.config.dosCompras;
    if ('presupuesto' in datos.config) config.presupuesto = validarPresupuesto(datos.config.presupuesto);
    if ('cenas' in datos.config) config.cenas = validarCenas(datos.config.cenas);
  }
  let prefs = { ...state.prefs, bienvenidaVista: true };
  if (partes.prefs) {
    const { version, bienvenidaVista, ...p } = datos.prefs;
    prefs = { ...prefs, ...p };
  }
  let semana = state.semana;
  if (partes.menu && datos.semana) {
    const s = datos.semana;
    semana = { ...state.semana, menuInicial: s.menuInicial, menus: s.menus, dias: s.dias, fijadas: s.fijadas, descartadas: s.descartadas };
  }
  return { ...state, config, prefs, semana };
}

export function setPref(state, k, v) {
  return { ...state, prefs: { ...state.prefs, [k]: v } };
}

export function pinesDe(state, dia) {
  return state.semana.fijadas[dia] || [];
}

export function estaFijada(state, dia, comida, ranura) {
  return pinesDe(state, dia).includes(claveRanura(comida, ranura));
}

export { ranurasDe };

// ── Pila de deshacer (§9): instantáneas { config, semana } en memoria ────
// Estado con lo guardado en una entrada del historial (las entradas sin despensa o semanas guardadas las dejan).
const restaurar = (state, e) => ({
  ...state, config: e.config, semana: e.semana,
  ...(e.despensa !== undefined ? { despensa: e.despensa } : {}),
  ...(e.guardadas !== undefined ? { guardadas: e.guardadas } : {}),
});

export class Historial {
  constructor(max = 20) {
    this.max = max;
    this.pila = [];
    this.seq = 0;
  }

  // Guarda el estado previo a una acción. Devuelve el id de la entrada.
  push(prev, etiqueta) {
    this.seq += 1;
    // Todo lo que una acción puede cambiar (las preferencias no se deshacen): la despensa y las semanas
    // guardadas también, o «Deshacer» de «¿Hay en casa?» o «Guardar semana» diría «Deshecho» sin cambiar nada.
    this.pila.push({ id: this.seq, config: prev.config, semana: prev.semana, despensa: prev.despensa, guardadas: prev.guardadas, etiqueta });
    if (this.pila.length > this.max) this.pila.shift();
    return this.seq;
  }

  get cima() { return this.pila[this.pila.length - 1] || null; }

  // Marca para el alcance del editor: solo se deshacen entradas con id > marca.
  marca() { return this.seq; }

  puedeDeshacer(desde = 0) {
    const c = this.cima;
    return !!c && c.id > desde;
  }

  deshacer(state, desde = 0) {
    if (!this.puedeDeshacer(desde)) return null;
    const e = this.pila.pop();
    return { state: restaurar(state, e), etiqueta: e.etiqueta, id: e.id };
  }

  // Deshace todas las entradas con id ≥ desdeId (p. ej. toda una optimización).
  deshacerHasta(state, desdeId) {
    let s = state; let ultima = null;
    while (this.cima && this.cima.id >= desdeId) {
      const e = this.pila.pop();
      s = restaurar(s, e);
      ultima = e;
    }
    return ultima ? { state: s, etiqueta: ultima.etiqueta } : null;
  }

  vaciar() { this.pila = []; }
}

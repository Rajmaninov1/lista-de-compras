// Presupuesto de la semana (Ajustes, opcional): cuánto costaría la semana con cada menú inicial y cuál es
// el más variado que cabe. Los tres menús cumplen las mismas reglas de salud; el costo es lo que se paga
// con paquetes enteros (como la tarjeta de la lista), sin descontar lo que ya hay en casa.

import { aplicarMenuInicial, setMenuInicial } from './state.js';
import { generarLista } from './shopping.js';
import { costosLista } from './costs.js';
import { setCenas, validarCenas, semanaInicial } from './menu.js';

export const MODOS_POR_VARIEDAD = ['variado', 'economico', 'muy_economico'];

let cache = { personas: null, exclusiones: null, reparto: null, cenas: null, val: null };
// { variado, economico, muy_economico }: pesos a pagar por la semana con cada menú inicial.
export function costoPorModo(state) {
  const c = state.config;
  if (cache.personas === c.personas && cache.exclusiones === c.exclusiones && cache.reparto === c.reparto && cache.cenas === c.cenas) return cache.val;
  const val = {};
  for (const m of MODOS_POR_VARIEDAD) {
    const otro = aplicarMenuInicial(setMenuInicial(state, m));
    val[m] = costosLista(generarLista(otro.semana.dias, c.personas, { dosCompras: false })).compra;
  }
  cache = { personas: c.personas, exclusiones: c.exclusiones, reparto: c.reparto, cenas: c.cenas, val };
  return val;
}

// Cuánto costaría la semana (con el menú inicial del hogar) con cada preferencia de cenas (Ajustes → «Cenas»).
// Una opción por llamada, para que el panel las pinte de a una sin trabar la pantalla.
const cacheCenas = new Map();
export function costoConCenas(state, v) {
  const c = state.config;
  const clave = [v, c.menuInicial].join('|');
  const previo = cacheCenas.get(clave);
  if (previo && previo.personas === c.personas && previo.exclusiones === c.exclusiones && previo.reparto === c.reparto) return previo.val;
  setCenas(v);
  try {
    // La semana del menú inicial tal cual (aplicarMenuInicial conserva lo que ya coincide con el menú).
    const val = costosLista(generarLista(semanaInicial(c.menuInicial), c.personas, { dosCompras: false })).compra;
    cacheCenas.set(clave, { personas: c.personas, exclusiones: c.exclusiones, reparto: c.reparto, val });
    return val;
  } finally { setCenas(validarCenas(c.cenas)); }
}

// El menú más variado que cabe en el presupuesto (null: ninguno cabe).
export const modoQueCabe = (costos, presupuesto) => MODOS_POR_VARIEDAD.find((m) => costos[m] <= presupuesto) ?? null;

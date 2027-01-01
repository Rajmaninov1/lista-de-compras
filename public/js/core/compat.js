// Motor de compatibilidad (§7): validez del día, vecinos de 1 paso, estados ✅/🟡/🔒 y soluciones.

import {
  DIAS, COMIDAS, PLATOS, ranurasDe, seleccionDe, aplicarCambio, diaInicial, claveComida, cambiosRanura, tocarOpcion, idsDe,
  opcionesDe, diaExcluido, TIPOS_CENA, tipoCena,
} from './menu.js';
import { claveExclusiones, sinPescado, listaSinPescado } from '../data/exclusiones.js';
import { nutrientesDia } from './nutrition.js';
import { cumple, cumpleSemana, fallos, umbrales } from './thresholds.js';
import { escalasEnvase } from './envases.js';

export const OK = 'ok';
export const CAMBIO = 'cambio';
export const BLOQ = 'bloq';

export function diaValido(day, dia, hogar) {
  if (claveExclusiones() && diaExcluido(day)) return false; // lleva algo que el hogar no come
  const esc = escalasEnvase(day, dia, hogar);
  for (const p of hogar) if (!cumple(nutrientesDia(day, dia, p, esc), p)) return false;
  return true;
}

// Por qué un día no cumple, en palabras: «A Persona 1 y Persona 2 les falta proteína hoy». null si cumple o
// si es por algo que el hogar no come. nombres: los de las personas (en orden).
const FALLO_TEXTO = {
  prot: 'proteína', hierro: 'hierro', vitC: 'vitamina C', fibra: 'fibra', ala: 'omega-3 vegetal', calcio: 'calcio', folato: 'folato',
  'grasa alta': 'grasa de más', 'grasa baja': 'grasa', 'grasa saturada': 'grasa saturada de más',
};
export function motivoDia(day, dia, hogar, nombres) {
  if (claveExclusiones() && diaExcluido(day)) return null;
  const esc = escalasEnvase(day, dia, hogar);
  const grupos = new Map();
  hogar.forEach((p, i) => {
    const v = nutrientesDia(day, dia, p, esc); const u = umbrales(p);
    const fs = fallos(v, u);
    if (!fs.length) return;
    // Proteína y fibra, con los gramos que faltan (redondeados hacia arriba): «~1 g de proteína».
    const gramos = Object.fromEntries(fs.filter((f) => f === 'prot' || f === 'fibra').map((f) => [f, Math.max(1, Math.ceil(u.min[f] - v[f]))]));
    const k = fs.map((f) => `${f}${gramos[f] ?? ''}`).join('|');
    if (!grupos.has(k)) grupos.set(k, { fs, gramos, ns: [] });
    grupos.get(k).ns.push(nombres[i]);
  });
  if (!grupos.size) return null;
  const y = (xs) => (xs.length < 2 ? xs[0] : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
  let poco = true;
  const out = [...grupos.values()].map(({ fs, gramos, ns }) => {
    const falta = fs.filter((f) => !/de más$/.test(FALLO_TEXTO[f] ?? ''));
    const sobra = fs.filter((f) => /de más$/.test(FALLO_TEXTO[f] ?? ''));
    const partes = [];
    const nombre = (f) => (gramos[f] ? `~${gramos[f]} g de ${FALLO_TEXTO[f]}` : FALLO_TEXTO[f] ?? f);
    if (fs.some((f) => !gramos[f] || gramos[f] > 5)) poco = false;
    if (falta.length) partes.push(`${ns.length > 1 ? 'les' : 'le'} falta ${y(falta.map(nombre))}`);
    if (sobra.length) partes.push(`${partes.length ? '' : (ns.length > 1 ? 'les ' : 'le ')}sobra ${y(sobra.map((f) => FALLO_TEXTO[f].replace(/ de más$/, '')))}`.trim());
    return `A ${y(ns)} ${partes.join(' y ')}`;
  }).join('; ');
  // Si falta poco, que se entienda que una sugerencia pequeña (cambiar la fruta) basta.
  return `${out} hoy${poco ? ': con un cambio pequeño alcanza' : ''}.`;
}

// ¿Le falta pescado graso a la semana? Alguna persona queda por debajo de la media de omega-3 (EPA y DHA).
export function faltaOmega3(dias, hogar) {
  if (sinPescado()) return false; // el hogar no come pescado: la regla semanal no se exige
  const esc = Object.fromEntries(DIAS.map((d) => [d, escalasEnvase(dias[d], d, hogar)]));
  // Quien no come pescado (Ajustes → persona) tampoco: su nota de la semana muestra la falta de omega-3.
  return hogar.some((p) => !listaSinPescado(p.excluye ?? []) && !cumpleSemana(DIAS.map((d) => nutrientesDia(dias[d], d, p, esc[d]))));
}

// Cambios de 1 paso de `day`. excluir: { comida, ranura } | null; conPlato: incluir cambios de plato;
// conTipo: incluir el cambio de tipo de cena (tazón ↔ salada).
export function cambiosDe(day, { excluir = null, conPlato = true, conTipo = true } = {}) {
  const out = [];
  for (const comida of COMIDAS) {
    if (comida === 'almuerzo' && conPlato) {
      for (const p of PLATOS) {
        if (p.id !== day.almuerzo.plato) out.push({ comida, ranura: 'plato', opcion: p.id });
      }
    }
    if (comida === 'cena' && conTipo) {
      for (const t of TIPOS_CENA) if (t.id !== tipoCena(day)) out.push({ comida, ranura: 'tipo', opcion: t.id });
    }
    const sel = seleccionDe(comida, day);
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false) continue;
      if (excluir && excluir.comida === comida && excluir.ranura === r.id) continue;
      for (const id of cambiosRanura(r, sel[r.id])) out.push({ comida, ranura: r.id, opcion: id });
    }
  }
  return out;
}

// Vecinos permitidos al evaluar la ranura s (§7): si s es del almuerzo o es el plato, sin cambio de plato.
function cambiosParaEvaluar(day, s) {
  const almuerzo = s.comida === 'almuerzo';
  const cena = s.comida === 'cena';
  return cambiosDe(day, { excluir: s.ranura === 'plato' || s.ranura === 'tipo' ? null : s, conPlato: !almuerzo, conTipo: !cena });
}

// Distancia al menú por defecto del día (§7, «cercanía»).
// Se mide contra el menú inicial del día en el modo vigente (§14.1).
export function distancia(day, dia) {
  const def = diaInicial(dia);
  let n = 0;
  for (const c of ['desayuno', 'cena']) {
    for (const k of Object.keys(def[c])) if (day[c][k] !== def[c][k]) n++;
  }
  const editables = ranurasDe('almuerzo', day).filter((r) => r.editable !== false);
  if (day.almuerzo.plato === def.almuerzo.plato) {
    for (const r of editables) if (day.almuerzo.ranuras[r.id] !== def.almuerzo.ranuras[r.id]) n++;
  } else n += 1 + editables.length;
  return n;
}

// Orden de catálogo de un cambio para desempatar.
function ordenCatalogo(day, c) {
  const ci = COMIDAS.indexOf(c.comida);
  if (c.ranura === 'plato') return [ci, -1, PLATOS.findIndex((p) => p.id === c.opcion)];
  if (c.ranura === 'tipo') return [ci, -1, TIPOS_CENA.findIndex((t) => t.id === c.opcion)];
  const rs = ranurasDe(c.comida, day);
  const ri = rs.findIndex((r) => r.id === c.ranura);
  // Mezcla: el lugar de su primer componente, después de él solo.
  const ids = idsDe(c.opcion);
  const oi = rs[ri].opciones.findIndex((o) => o.id === ids[0]) + (ids.length - 1) * 0.01;
  return [ci, ri, oi];
}

export function compararCatalogo(day, a, b) {
  const x = ordenCatalogo(day, a); const y = ordenCatalogo(day, b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

function ordenarSoluciones(base, dia, sols) {
  return sols
    .map((c) => ({ c, d: distancia(aplicarCambio(base, c), dia) }))
    .sort((a, b) => a.d - b.d || compararCatalogo(base, a.c, b.c))
    .map((x) => x.c);
}

export function toca(cambio, pines) {
  if (!pines) return false;
  if (cambio.ranura === 'plato') {
    return pines.includes('almuerzo.plato') || pines.some((k) => k.startsWith('almuerzo.'));
  }
  if (cambio.comida === 'cena' && cambio.ranura === 'tipo') return pines.some((k) => k.startsWith('cena.'));
  return pines.includes(`${cambio.comida}.${cambio.ranura}`);
}

// Estado de elegir `opcion` en { comida, ranura } (ranura 'plato' para el selector de plato).
export function estadoOpcion(day, dia, hogar, comida, ranura, opcion, { conSoluciones = false } = {}) {
  const d2 = aplicarCambio(day, { comida, ranura, opcion });
  if (diaValido(d2, dia, hogar)) return { estado: OK, dia: d2, soluciones: [] };
  const vecinos = cambiosParaEvaluar(d2, { comida, ranura });
  const sols = [];
  for (const c of vecinos) {
    if (diaValido(aplicarCambio(d2, c), dia, hogar)) {
      sols.push(c);
      if (!conSoluciones) break;
    }
  }
  if (!sols.length) return { estado: BLOQ, dia: d2, soluciones: [] };
  return { estado: CAMBIO, dia: d2, soluciones: conSoluciones ? ordenarSoluciones(d2, dia, sols) : sols };
}

// Soluciones del día (§7): vecinos válidos del estado actual, sin excluir ninguna ranura.
export function solucionesDia(day, dia, hogar) {
  const sols = cambiosDe(day, { conPlato: true }).filter((c) => diaValido(aplicarCambio(day, c), dia, hogar));
  return ordenarSoluciones(day, dia, sols);
}

// Estados de todas las opciones de una comida.
export function estadosComida(day, dia, hogar, comida) {
  const res = {};
  if (comida === 'almuerzo') {
    res.plato = {};
    for (const p of PLATOS) {
      res.plato[p.id] = p.id === day.almuerzo.plato ? null : estadoOpcion(day, dia, hogar, 'almuerzo', 'plato', p.id).estado;
    }
  }
  if (comida === 'cena') {
    res.tipo = {};
    for (const t of TIPOS_CENA) res.tipo[t.id] = t.id === tipoCena(day) ? null : estadoOpcion(day, dia, hogar, 'cena', 'tipo', t.id).estado;
  }
  const sel = seleccionDe(comida, day);
  for (const r of ranurasDe(comida, day)) {
    if (r.editable === false) continue;
    res[r.id] = {};
    for (const o of opcionesDe(r)) {
      if (r.mezcla) {
        // Con mezcla, el estado de un componente es el de marcarlo o desmarcarlo (null: no se puede).
        const t = tocarOpcion(r, sel[r.id], o.id);
        res[r.id][o.id] = t ? estadoOpcion(day, dia, hogar, comida, r.id, t).estado : null;
      } else res[r.id][o.id] = o.id === sel[r.id] ? null : estadoOpcion(day, dia, hogar, comida, r.id, o.id).estado;
    }
  }
  return res;
}

export function almuerzosCompatibles(day, dia, hogar) {
  return PLATOS.filter((p) => p.id !== day.almuerzo.plato
    && estadoOpcion(day, dia, hogar, 'almuerzo', 'plato', p.id).estado === OK).length;
}

export { claveComida };

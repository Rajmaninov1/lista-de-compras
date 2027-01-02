// Lectura del menú (pestaña Menú): cada comida por partes, con nombres cortos, y lo que se repite toda la
// semana aparte, para que cada día muestre solo lo que cambia.

import { DIAS, COMIDAS, ranurasDe, seleccionDe, buscarOpcion, etiquetaRanura, unirNombres, tipoCena } from './menu.js';
import { NOMBRE_CORTO } from '../data/nombres-cortos.js';

// Las ranuras que definen el plato: van primero y resaltadas.
const PRINCIPAL = { desayuno: 'proteina', almuerzo: 'proteina', cena: 'base' };

const corto = (o) => NOMBRE_CORTO[o.id] ?? o.nombre;

// Nombre corto de una opción (o mezcla: sus componentes, cada uno corto).
export function nombreCorto(r, o) {
  if (!o) return '';
  if (!o.partes) return corto(o);
  return unirNombres(o.partes.map((id) => corto(r.opciones.find((x) => x.id === id) ?? { id, nombre: id })));
}

// Polvos (se disuelven en la leche, el yogur o el agua): la tarjeta lo dice, porque «Proteína vegetal» solo
// no dice qué es ni cómo se toma.
export const POLVOS = new Set(['proteina_vegetal', 'bebida_proteica', 'bebida_almendras']);
export function esPolvo(comida, day, ranura) {
  const r = ranurasDe(comida, day).find((x) => x.id === ranura);
  const o = r ? buscarOpcion(r, seleccionDe(comida, day)[ranura]) : null;
  const items = o?.items ?? [];
  return items.length > 0 && items.every((x) => POLVOS.has(x.food));
}

// Cómo se toman los polvos (uno o varios): va donde se nombran, en el teléfono y en la tabla de la semana.
export const modoPolvo = (n) => `${n > 1 ? 'disueltas' : 'disuelta'} en la leche, el yogur o el agua (sin calentar)`;

// «En polvo, toda la semana: proteína vegetal y bebida proteica» / «Toda la semana: granola · en polvo: …».
export function textoFijos(comida, day, partes) {
  const polvo = partes.filter((p) => esPolvo(comida, day, p.ranura));
  const otros = partes.filter((p) => !polvo.includes(p));
  const y = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
  const enPolvo = y(polvo.map((p) => p.nombre.toLowerCase()));
  // Cómo se toman va en la tarjeta (antes solo en «Porciones»): «proteína vegetal» sola no lo dice.
  const modo = modoPolvo(polvo.length);
  if (!otros.length) return `En polvo, toda la semana: ${enPolvo}, ${modo}`;
  return `Toda la semana: ${otros.map((p) => p.nombre).join(' · ')}${polvo.length ? ` · en polvo: ${enPolvo}, ${modo}` : ''}`;
}

// Partes de una comida: [{ ranura, etiqueta, nombre, principal, sel }] (editables y no vacías), la principal primero.
export function partesComida(comida, day) {
  const sel = seleccionDe(comida, day);
  const out = [];
  for (const r of ranurasDe(comida, day)) {
    if (r.editable === false) continue;
    const o = buscarOpcion(r, sel[r.id]);
    if (!o || o.vacia) continue;
    out.push({ ranura: r.id, etiqueta: etiquetaRanura(comida, day, r.id), nombre: nombreCorto(r, o), principal: (comida === 'cena' && tipoCena(day) === 'salada' ? 'proteina' : PRINCIPAL[comida]) === r.id, sel: sel[r.id] });
  }
  return out.sort((a, b) => b.principal - a.principal);
}

// Ranuras con la misma elección los 7 días: { comida: Set(ranura) }. La principal nunca: define cada día.
export function fijosSemana(dias) {
  const out = {};
  for (const c of COMIDAS) {
    const porDia = DIAS.map((d) => new Map(partesComida(c, dias[d]).map((p) => [p.ranura, p.sel])));
    out[c] = new Set([...porDia[0].keys()].filter((k) => k !== PRINCIPAL[c] && porDia.every((m) => m.has(k) && m.get(k) === porDia[0].get(k))));
  }
  return out;
}

// Rango corto de la semana: «28 dic – 3 ene» o «5 – 11 ene».
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function rangoSemana(id) {
  const [y, m, d] = id.split('-').map(Number);
  const a = new Date(y, m - 1, d);
  const b = new Date(y, m - 1, d + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MES[b.getMonth()]}` : `${a.getDate()} ${MES[a.getMonth()]} – ${b.getDate()} ${MES[b.getMonth()]}`;
}

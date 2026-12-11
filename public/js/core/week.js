// Semana vigente: empieza el lunes a las 03:00 hora local (§9). Funciones puras con `now` inyectado.
// Nunca se restan milisegundos: se usa setDate, así el horario de verano no afecta.

import { DIAS } from './menu.js';

export function inicioSemana(now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 3, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (now < d) d.setDate(d.getDate() - 7);
  return d;
}

const pad = (n) => String(n).padStart(2, '0');

export function weekId(now) {
  const d = inicioSemana(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function proximoReinicio(now) {
  const d = inicioSemana(now);
  d.setDate(d.getDate() + 7);
  return d;
}

// Día de la semana vigente que corresponde a `now` (lunes 00:00–02:59 → domingo).
export function diaActual(now) {
  const ini = inicioSemana(now);
  const d0 = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let i = 0;
  const x = new Date(d0);
  while (x < hoy && i < 7) { x.setDate(x.getDate() + 1); i++; }
  return DIAS[Math.min(6, i)];
}

const MESES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];

export function etiquetaSemana(id) {
  const [y, m, d] = id.split('-').map(Number);
  const a = new Date(y, m - 1, d);
  const b = new Date(y, m - 1, d);
  b.setDate(b.getDate() + 6);
  if (a.getMonth() === b.getMonth()) return `Semana del ${a.getDate()} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
  return `Semana del ${a.getDate()} de ${MESES[a.getMonth()]} al ${b.getDate()} de ${MESES[b.getMonth()]}`;
}

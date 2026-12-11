// Metas absolutas de bloqueo (§5.4). Hierro, vitamina C, fibra, calcio y folato son DRI.
// La proteína al 15 % de K y la grasa máxima del 40 % son umbrales elegidos a propósito.

export const BLOQUEO_MINIMOS = [
  { clave: 'prot', meta: { H: (K) => Math.max(56, (0.15 * K) / 4), M: (K) => Math.max(46, (0.15 * K) / 4) } },
  { clave: 'hierro', meta: { H: () => 8, M: () => 18 } },
  { clave: 'vitC', meta: { H: () => 90, M: () => 75 } },
  { clave: 'fibra', meta: { H: (K) => (14 * K) / 1000, M: (K) => (14 * K) / 1000 } },
  { clave: 'calcio', meta: { H: () => 1000, M: () => 1000 } },
  { clave: 'folato', meta: { H: () => 400, M: () => 400 } },
];

export const GRASA_MAX = 0.40;

// Tolerancias (§5.4). Ajustables solo dentro de los rangos documentados:
//   TOL_META ∈ [0,80; 1,00], TOL_REF ∈ [0,85; 1,00] (nunca > 1), TOL_GRASA = 1,05.
export const TOL_META = 0.90;
export const TOL_REF = 0.95;
export const TOL_GRASA = 1.05;

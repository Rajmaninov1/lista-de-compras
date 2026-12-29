// Hogar (configuración de personas) y su validación (§9).

import { KCAL_MIN, KCAL_MAX, K0 } from './portions.js';
import { EDADES, EDAD_DEFECTO } from '../data/targets.js';

export const MAX_PERSONAS = 12;

let seq = 0;
export function nuevoId() {
  seq += 1;
  return `p${Date.now().toString(36)}${seq.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function personaPorDefecto(genero, id = nuevoId()) {
  return { id, nombre: '', genero, kcal: K0[genero], edad: EDAD_DEFECTO, suplementos: genero === 'H', revisar: false };
}

export const HOGAR_POR_DEFECTO = Object.freeze([
  personaPorDefecto('H', 'h1'), personaPorDefecto('H', 'h2'), personaPorDefecto('M', 'm1'), personaPorDefecto('M', 'm2'),
].map(Object.freeze));

export function hogarPorDefecto() {
  return HOGAR_POR_DEFECTO.map((p) => ({ ...p }));
}

// Interpreta un texto de kcal («1.900», «1,900», «1 900»). Devuelve número o null.
export function parsearKcal(texto) {
  if (typeof texto === 'number') return Number.isFinite(texto) ? texto : null;
  if (typeof texto !== 'string') return null;
  const limpio = texto.replace(/[.,\s]/g, '');
  if (!/^\d+$/.test(limpio)) return null;
  return Number(limpio);
}

export function acotar(k) {
  return Math.min(KCAL_MAX, Math.max(KCAL_MIN, Math.round(k)));
}

// Valida una persona campo por campo: primero el género, luego lo que depende de él.
export function validarPersona(raw, idsUsados) {
  const p = raw && typeof raw === 'object' ? raw : {};
  let revisar = p.revisar === true;
  let genero = p.genero;
  if (genero !== 'H' && genero !== 'M') { genero = 'M'; revisar = true; }
  let kcal = typeof p.kcal === 'number' && Number.isFinite(p.kcal) ? p.kcal : null;
  if (kcal === null) { kcal = K0[genero]; revisar = true; } else if (acotar(kcal) !== kcal) { kcal = acotar(kcal); revisar = true; }
  let { suplementos } = p;
  if (typeof suplementos !== 'boolean') { suplementos = genero === 'H'; revisar = true; }
  // Sin el campo (datos guardados antes de existir): 19 a 50 años, sin pedir revisión.
  const edad = EDADES.includes(p.edad) ? p.edad : EDAD_DEFECTO;
  const nombre = typeof p.nombre === 'string' ? p.nombre.slice(0, 40) : '';
  let id = typeof p.id === 'string' && p.id ? p.id : nuevoId();
  if (idsUsados.has(id)) id = nuevoId();
  idsUsados.add(id);
  return { id, nombre, genero, kcal, edad, suplementos, revisar };
}

export function validarHogar(personas) {
  if (!Array.isArray(personas) || personas.length === 0) return hogarPorDefecto();
  const ids = new Set();
  return personas.slice(0, MAX_PERSONAS).map((p) => validarPersona(p, ids));
}

export const claveHogar = (h) => h.map((p) => `${p.genero}${p.kcal}${p.suplementos ? 's' : ''}${p.edad && p.edad !== EDAD_DEFECTO ? `e${p.edad}` : ''}`).join(',');

// Hogar (configuración de personas) y su validación (§9).

import { KCAL_MIN, KCAL_MAX, K0 } from './portions.js';
import { EDADES, EDAD_DEFECTO, ANIOS_MIN, ANIOS_MAX, ESTADOS, grupoDeAnios, perfilDe } from '../data/targets.js';
import { ACTIVIDADES, ACTIVIDAD_DEFECTO, OBJETIVOS, admiteObjetivo } from './calorias.js';
import { validarExclusiones } from '../data/exclusiones.js';

export const PESO_MIN = 15;
export const PESO_MAX = 250;
export const ESTATURA_MIN = 90;
export const ESTATURA_MAX = 230;
export const PROT_POR_KG = [1.6, 1.8, 2];

// Comidas fuera de casa: { comida: [días] } en que la persona no come esa comida en casa. Esa porción no
// se sirve ni se compra; la nota y las reglas la cuentan como si fuera la del menú.
const DIAS_SEMANA = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
const COMIDAS_DIA = ['desayuno', 'almuerzo', 'cena'];
export const FUERA_VACIO = Object.freeze({ desayuno: [], almuerzo: [], cena: [] });
export const enCasa = (p, dia, comida) => !p.fuera?.[comida]?.includes(dia);
export function validarFuera(f) {
  const o = f && typeof f === 'object' ? f : {};
  return Object.fromEntries(COMIDAS_DIA.map((c) => [c, DIAS_SEMANA.filter((d) => Array.isArray(o[c]) && o[c].includes(d))]));
}
export const comidasFuera = (p) => COMIDAS_DIA.reduce((s, c) => s + (p.fuera?.[c]?.length ?? 0), 0);
// Clave de lo que una persona come fuera un día (para las cachés por día).
export const claveFuera = (p, dia) => COMIDAS_DIA.map((c) => (enCasa(p, dia, c) ? '' : c[0])).join('');

export const MAX_PERSONAS = 12;

let seq = 0;
export function nuevoId() {
  seq += 1;
  return `p${Date.now().toString(36)}${seq.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function personaPorDefecto(genero, id = nuevoId()) {
  return { id, nombre: '', genero, kcal: K0[genero], edad: EDAD_DEFECTO, suplementos: false, revisar: false, ...PERFIL_VACIO };
}

// Datos opcionales del perfil (calculadora de kcal, embarazo o lactancia, proteína por peso). null = sin dato.
export const PERFIL_VACIO = Object.freeze({ anios: null, peso: null, estatura: null, actividad: ACTIVIDAD_DEFECTO, objetivo: 'mantener', estado: null, protPorKg: null, fuera: FUERA_VACIO, excluye: Object.freeze([]) });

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
  if (typeof suplementos !== 'boolean') { suplementos = false; revisar = true; }
  const nombre = typeof p.nombre === 'string' ? p.nombre.slice(0, 40) : '';
  let id = typeof p.id === 'string' && p.id ? p.id : nuevoId();
  if (idsUsados.has(id)) id = nuevoId();
  idsUsados.add(id);
  return { id, nombre, genero, kcal, suplementos, revisar, ...validarPerfil(p, genero) };
}

export const MENORES = ['4-8', '9-13', '14-18'];
export const esMenor = (p) => MENORES.includes(p.edad);

const numeroEn = (x, a, b, entero = false) => (typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b ? (entero ? Math.round(x) : Math.round(x * 10) / 10) : null);

// Campos del perfil. Con la edad en años, el grupo de edad sale de ella; sin ella (datos guardados antes),
// se conserva el grupo de adultos elegido (19 a 50 si no hay).
export function validarPerfil(p, genero) {
  const anios = numeroEn(p.anios, ANIOS_MIN, ANIOS_MAX, true);
  const edad = anios !== null ? grupoDeAnios(anios) : EDADES.includes(p.edad) ? p.edad : EDAD_DEFECTO;
  const peso = numeroEn(p.peso, PESO_MIN, PESO_MAX);
  const estatura = numeroEn(p.estatura, ESTATURA_MIN, ESTATURA_MAX, true);
  const actividad = ACTIVIDADES.includes(p.actividad) ? p.actividad : ACTIVIDAD_DEFECTO;
  // Embarazo y lactancia: mujeres de 14 a 50 años (o del grupo de 19 a 50 sin la edad en años).
  const estado = genero === 'M' && ESTADOS.includes(p.estado) && ['14-18', '19-50'].includes(edad) ? p.estado : null;
  const base = { anios, edad, peso, estatura, actividad, estado };
  const objetivo = OBJETIVOS.includes(p.objetivo) && admiteObjetivo({ genero, ...base }) ? p.objetivo : 'mantener';
  const protPorKg = PROT_POR_KG.includes(p.protPorKg) ? p.protPorKg : null;
  // Los menores de 18 años van sin suplementos: ni creatina ni polvos de proteína (su cena lleva yogur o
  // semillas en su lugar, persona-dia.js). Quien marca «Sin suplementos» tampoco usa creatina.
  const menor = MENORES.includes(edad);
  const excluye = validarExclusiones(menor ? [...(p.excluye ?? []), 'suplementos'] : p.excluye);
  const sinCreatina = (menor || excluye.includes('suplementos')) && p.suplementos ? { suplementos: false } : {};
  return { ...base, objetivo, protPorKg, fuera: validarFuera(p.fuera), excluye, ...sinCreatina };
}

export function validarHogar(personas) {
  if (!Array.isArray(personas) || personas.length === 0) return hogarPorDefecto();
  const ids = new Set();
  return personas.slice(0, MAX_PERSONAS).map((p) => validarPersona(p, ids));
}

export const claveHogar = (h) => h.map((p) => {
  const f = perfilDe(p);
  const fuera = DIAS_SEMANA.map((d) => claveFuera(p, d)).join('');
  return `${p.genero}${p.kcal}${p.suplementos ? 's' : ''}${f.edad !== EDAD_DEFECTO ? `e${f.edad}` : ''}${f.estado ? `x${f.estado}` : ''}${f.protG ? `p${f.protG}` : ''}${fuera ? `f${DIAS_SEMANA.map((d) => claveFuera(p, d) || '-').join('')}` : ''}${p.excluye?.length ? `x[${p.excluye.join(',')}]` : ''}`;
}).join(',');

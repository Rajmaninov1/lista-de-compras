// Alimentos que no come una persona (Ajustes → persona). El menú es el mismo para todo el hogar; a quien
// no come algo se le cambia solo lo necesario:
//   1. cada ranura con algo que no come pasa (con mezcla) a lo que queda de ella o a la opción permitida
//      que deja su día más cerca de cumplir las reglas (y, a igualdad, la más parecida en proteína y kcal);
//   2. si aún no cumple, hasta PASOS cambios de una opción más en su plato, cada uno el que más acerca.
// Las porciones y los nutrientes de la persona se calculan con su día (portions.js, nutrition.js).

import { COMIDAS, ranurasDe, seleccionDe, buscarOpcion, normalizarOpcion, aplicarCambio, idsDe, SEP, permitidaPara, cambiosRanura, claveComida } from './menu.js';
import { alimentosDe, claveExclusiones } from '../data/exclusiones.js';
import { FOOD, gramos } from '../data/foods.js';
import { nutrientesDia } from './nutrition.js';
import { umbrales, fraccionGrasa, fraccionSat } from './thresholds.js';
import { reparto, clavePorciones } from './portions.js';

const PASOS = 4;
const SIN_CAMBIOS = Object.freeze([]);

const perfilOpcion = (o) => o.items.reduce((a, x) => {
  const f = FOOD[x.food]; const g = gramos(f, x.q);
  return { prot: a.prot + (g * f.por100.prot) / 100, kcal: a.kcal + (g * f.por100.kcal) / 100 };
}, { prot: 0, kcal: 0 });

// Cuánto le falta al día de la persona para cumplir (0: cumple). `base`: la persona sin exclusiones.
function faltante(day, dia, base) {
  const v = nutrientesDia(day, dia, base);
  const u = umbrales(base);
  let s = 0;
  for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) s += (x - (v[k] || 0)) / x;
  const fg = fraccionGrasa(v); const fs = fraccionSat(v);
  if (fg > u.grasaMax) s += (fg - u.grasaMax) / u.grasaMax;
  if (fg < u.grasaMin) s += (u.grasaMin - fg) / u.grasaMin;
  if (fs > u.satMax) s += (fs - u.satMax) / u.satMax;
  return s;
}

const cache = new WeakMap(); // día → Map(clave → { day, cambios })
// { day, cambios: [{ comida, ranura, de, a }] } con el día que se le sirve a la persona.
export function diaDePersona(day, dia, persona) {
  const lista = persona.excluye;
  if (!lista?.length) return { day, cambios: SIN_CAMBIOS };
  let m = cache.get(day);
  if (!m) { m = new Map(); cache.set(day, m); }
  const r = reparto();
  const k = `${dia}|${clavePorciones(persona)}|${claveExclusiones()}|${r.desayuno},${r.almuerzo},${r.cena}`;
  let out = m.get(k);
  if (!out) { out = sustituir(day, dia, persona); m.set(k, out); }
  return out;
}

// La persona sin exclusiones: con ella se calculan las porciones del día ya cambiado.
export const sinExclusiones = (persona) => (persona.excluye?.length ? { ...persona, excluye: SIN_CAMBIOS } : persona);

function sustituir(day, dia, persona) {
  const lista = persona.excluye;
  const prohibidos = alimentosDe(lista);
  const base = sinExclusiones(persona);
  const lleva = (r, id) => idsDe(id).some((x) => { const o = r.opciones.find((y) => y.id === x); return o && o.items.some((it) => prohibidos.has(it.food)); });
  const cambios = new Map(); // comida.ranura → { comida, ranura, de }
  const anotar = (d, c, rid, nuevo) => {
    const r = ranurasDe(c, d).find((x) => x.id === rid);
    const key = `${c}.${rid}`;
    if (!cambios.has(key)) cambios.set(key, { comida: c, ranura: rid, de: buscarOpcion(r, seleccionDe(c, d)[rid])?.nombre });
    return aplicarCambio(d, { comida: c, ranura: rid, opcion: nuevo });
  };
  let d = day;
  // 1. Lo que no come.
  for (const c of COMIDAS) {
    for (const r of ranurasDe(c, d)) {
      const sel = seleccionDe(c, d)[r.id];
      const o0 = buscarOpcion(r, sel);
      if (!o0 || !lleva(r, sel)) continue;
      let ids = [];
      if (r.mezcla) {
        const quedan = idsDe(sel).filter((x) => { const o = r.opciones.find((y) => y.id === x); return o && permitidaPara(o, lista, prohibidos); });
        const id = quedan.length ? normalizarOpcion(r, quedan.join(SEP)) : null;
        if (id && buscarOpcion(r, id)) ids = [id];
      }
      if (!ids.length) {
        const legumbre = c === 'almuerzo' ? d.almuerzo.ranuras.legumbre : null;
        ids = r.opciones.filter((o) => !o.soloMezcla && !(o.vacia && !o0.vacia) && permitidaPara(o, lista, prohibidos)
          && !(legumbre && r.id === 'proteina' && o.id === `${legumbre}_proteina`)).map((o) => o.id);
      }
      if (!ids.length) continue; // sin alternativa en el catálogo: se deja
      const p0 = perfilOpcion(o0);
      let mejor = null; let mf = Infinity; let md = Infinity;
      for (const id of ids) {
        const prueba = aplicarCambio(d, { comida: c, ranura: r.id, opcion: id });
        const f = faltante(prueba, dia, base);
        const p = perfilOpcion(buscarOpcion(r, id));
        const dist = Math.abs(p.prot - p0.prot) / (p0.prot + 5) + Math.abs(p.kcal - p0.kcal) / (p0.kcal + 50);
        if (f < mf - 1e-9 || (f < mf + 1e-9 && dist < md)) { mejor = id; mf = f; md = dist; }
      }
      d = anotar(d, c, r.id, mejor);
    }
  }
  // 2. Si su día aún no cumple, cambios de una opción en su plato (sin cambiar de plato).
  let falta = faltante(d, dia, base);
  for (let i = 0; i < PASOS && falta > 1e-9; i++) {
    let mejor = null;
    for (const c of COMIDAS) {
      for (const r of ranurasDe(c, d)) {
        if (r.editable === false) continue;
        for (const id of cambiosRanura(r, seleccionDe(c, d)[r.id])) {
          const o = buscarOpcion(r, id);
          if (!o || !permitidaPara(o, lista, prohibidos)) continue;
          if (c === 'almuerzo' && r.id === 'proteina' && id === `${d.almuerzo.ranuras.legumbre}_proteina`) continue;
          const f = faltante(aplicarCambio(d, { comida: c, ranura: r.id, opcion: id }), dia, base);
          if (f < (mejor?.f ?? falta) - 1e-9) mejor = { c, rid: r.id, id, f };
        }
      }
    }
    if (!mejor) break;
    d = anotar(d, mejor.c, mejor.rid, mejor.id);
    falta = mejor.f;
  }
  const lst = [...cambios.values()].map((x) => {
    const r = ranurasDe(x.comida, d).find((y) => y.id === x.ranura);
    return { ...x, a: buscarOpcion(r, seleccionDe(x.comida, d)[x.ranura])?.nombre };
  }).filter((x) => x.a !== x.de);
  return { day: d, cambios: Object.freeze(lst) };
}

// Clave de la selección de una comida tal como se le sirve a la persona (para las cachés).
export function claveComidaPersona(comida, day, dia, persona) {
  return claveComida(comida, diaDePersona(day, dia, persona).day);
}

const minus = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
export const listaNombres = (ns) => (ns.length < 2 ? ns[0] ?? '' : `${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`);

// Cambios de una comida para quien no come algo, agrupados: [{ nombres, de, a, texto }] con
// texto «Ana: lentejas (como proteína) en vez de pechuga». nombres: los de las personas (en orden).
export function cambiosComida(day, dia, hogar, comida, nombres) {
  // Una línea por persona (o por grupo con los mismos cambios): «Sofía: más yogur griego y bebida de
  // almendras en vez de los polvos», no una línea por ranura con los nombres largos de las opciones.
  const grupos = new Map();
  hogar.forEach((p, i) => {
    const xs = diaDePersona(day, dia, p).cambios.filter((x) => x.comida === comida);
    if (!xs.length) return;
    const k = xs.map((x) => `${x.de}→${x.a}`).join('|');
    if (!grupos.has(k)) grupos.set(k, { nombres: [], xs, de: xs.map((x) => x.de).join(' y '), a: xs.map((x) => x.a).join(' y ') });
    grupos.get(k).nombres.push(nombres[i]);
  });
  return [...grupos.values()].map((g) => ({ nombres: g.nombres, de: g.de, a: g.a, texto: `${listaNombres(g.nombres)}: ${textoCambios(g.xs)}` }));
}

// «más yogur griego» (porción adicional), sin «en polvo»; los polvos que se quitan, juntos: «los polvos».
const POLVO = /proteína vegetal|en polvo/i;
const limpio = (n) => {
  const t = minus(n ?? '').replace(/\s+en polvo/, '');
  return /\(porción adicional\)/.test(t) ? `más ${t.replace(/\s*\(porción adicional\)/, '')}` : t;
};
export function textoCambios(xs) {
  const as = listaNombres(xs.map((x) => limpio(x.a)));
  const des = xs.length > 1 && xs.every((x) => POLVO.test(x.de ?? '')) ? 'los polvos' : listaNombres(xs.map((x) => limpio(x.de)));
  return `${as} en vez de ${des}`;
}

// Cambios de todo el hogar en un día (cada ranura cambiada a cada persona cuenta uno).
export const cambiosHogar = (day, dia, hogar) => hogar.reduce((s, p) => s + diaDePersona(day, dia, p).cambios.length, 0);

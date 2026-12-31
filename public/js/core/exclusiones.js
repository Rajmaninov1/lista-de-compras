// Reparación de los días con alimentos que el hogar no come (Ajustes, data/exclusiones.js).
// Cada ranura con algo excluido pasa a la opción permitida que deja el día más cerca de cumplir las reglas
// (y con mejor nota); si aún no cumple, se busca por pasos: hasta PASOS cambios de una opción, cada vez el
// que más acerca a cumplir. El menú inicial se repara con el hogar vigente (setHogarExclusiones), con caché.

import {
  COMIDAS, ranurasDe, seleccionDe, aplicarCambio, opcionesDe, opcionPermitida, seleccionExcluida, idsDe, SEP,
  normalizarOpcion, buscarOpcion, setReparador, diaExcluido, tipoCena, itemsDe, tipoPreferido, cenasPreferidas,
} from './menu.js';
import { cambiosDe } from './compat.js';
import { nutrientesDia } from './nutrition.js';
import { umbrales, fraccionGrasa, fraccionSat } from './thresholds.js';
import { valorOptimizar, valorNotaDia } from './score.js';
import { costoDia } from './costs.js';
import { escalasEnvase } from './envases.js';
import { claveHogar } from './household.js';
import { reparto } from './portions.js';
import { claveExclusiones, sinPescado, ALIMENTOS_EXCLUIDOS, exclusiones } from '../data/exclusiones.js';

const PASOS = 16;

// Cuánto le falta al día para cumplir las reglas de nutrición (0: cumple), sumando lo que falta de cada
// regla en proporción, para todas las personas. Las exclusiones no cuentan: se quitan ranura a ranura.
export function faltante(day, dia, hogar) {
  const esc = escalasEnvase(day, dia, hogar);
  let s = 0;
  for (const p of hogar) {
    const v = nutrientesDia(day, dia, p, esc);
    const u = umbrales(p);
    for (const [k, x] of Object.entries(u.min)) if (!(v[k] >= x)) s += (x - (v[k] || 0)) / x;
    const fg = fraccionGrasa(v); const fs = fraccionSat(v);
    if (fg > u.grasaMax) s += (fg - u.grasaMax) / u.grasaMax;
    if (fg < u.grasaMin) s += (u.grasaMin - fg) / u.grasaMin;
    if (fs > u.satMax) s += (fs - u.satMax) / u.satMax;
  }
  return s;
}

// Lentejas como proteína y lentejas como legumbre: se evita la misma legumbre dos veces.
const legumbreRepetida = (d) => [`${d.almuerzo.ranuras.legumbre}_proteina`, `${d.almuerzo.ranuras.legumbre}_grande`].includes(d.almuerzo.ranuras.proteina);

// Soya texturizada a lo sumo 3 veces por semana (variedad), y nunca dos veces el mismo día: en el almuerzo
// solo lunes, miércoles y viernes; en la cena, martes, jueves y sábado.
const DIAS_SOYA = { almuerzo: ['lun', 'mie', 'vie'], cena: ['mar', 'jue', 'sab'] };
const conSoya = (c, d) => itemsDe(c, d).some((x) => x.food === 'soya');
const soyaFuera = (d, dia) => ['almuerzo', 'cena'].some((c) => conSoya(c, d) && !DIAS_SOYA[c].includes(dia));

// El más cerca de cumplir; entre los empatados, el de mejor nota. Si alguno respeta los días de la soya,
// solo esos (un día que ya la trae fuera de sus días, p. ej. elegida a mano, no se queda sin candidatos).
function mejor(todos, dia, hogar) {
  const sinRepetir = todos.filter((d) => !legumbreRepetida(d));
  const enSusDias = sinRepetir.filter((d) => !soyaFuera(d, dia));
  const dias = enSusDias.length ? enSusDias : sinRepetir;
  if (!dias.length) return { day: null, falta: Infinity };
  const fs = dias.map((d) => faltante(d, dia, hogar));
  const m = Math.min(...fs);
  let best = null; let bv = -Infinity;
  dias.forEach((d, i) => {
    if (fs[i] > m + 1e-9) return;
    const v = valorOptimizar(d, dia, hogar);
    if (v > bv) { bv = v; best = d; }
  });
  return { day: best, falta: m };
}

// Candidatos para una ranura con algo excluido: con mezcla, lo que queda de ella; si no queda nada (o
// sin mezcla), cada opción permitida.
function candidatos(r, sel) {
  if (r.mezcla) {
    const quedan = idsDe(sel).filter((x) => { const o = r.opciones.find((y) => y.id === x); return o && opcionPermitida(o); });
    const id = quedan.length ? normalizarOpcion(r, quedan.join(SEP)) : null;
    if (id && buscarOpcion(r, id)) return [id];
  }
  return opcionesDe(r).filter((o) => !o.soloMezcla).map((o) => o.id);
}

function parDeCambios(ops, dia, hogar, excluir, falta) {
  const primeros = ops.map((d) => ({ d, f: faltante(d, dia, hogar) })).sort((a, b) => a.f - b.f).slice(0, 6);
  let best = null;
  for (const { d } of primeros) {
    const m = mejor(cambiosDe(d, { conPlato: false, conTipo: false, excluir }).map((x) => aplicarCambio(d, x)), dia, hogar);
    if (m.day && m.falta < falta && (!best || m.falta < best.falta)) best = m;
  }
  return best;
}

// Sin suplementos: con el día ya cumpliendo, hasta AHORRO_PASOS cambios de una opción que lo abaratan (al
// menos 1 %) sin dejar de cumplir ni bajar la nota más de 1 punto bajo la de partida (o bajo 97). Así la proteína que daban los
// polvos pasa de la cena (yogur griego, lo caro) al almuerzo (soya texturizada o legumbre), si cabe.
const AHORRO_PASOS = 4;
const PROTEINA_VEGETAL = new Set(['soya', 'lentejas_proteina', 'garbanzos_proteina', 'frijoles_proteina', 'soya_grande', 'lentejas_grande', 'frijoles_grande']);
// Solo las ranuras de la proteína (lo que pesa en el costo); probar todas tarda segundos en un teléfono.
const RANURAS_AHORRO = new Set(['almuerzo.proteina', 'almuerzo.legumbre', 'cena.tipo', 'cena.base', 'cena.proteina', 'cena.complemento', 'cena.bebida']);
function abaratar(d0, dia, hogar, excluir) {
  let d = d0;
  let costo = costoDia(d, dia, hogar);
  const notaMin = Math.min(valorNotaDia(d, dia, hogar), 97) - 1;
  for (let i = 0; i < AHORRO_PASOS; i++) {
    let best = null;
    // El tipo de cena solo se cambia por ahorro si el hogar no eligió cenas saladas (Ajustes → «Cenas»).
    const xs = cambiosDe(d, { conPlato: false, conTipo: cenasPreferidas() === 'tazon', excluir })
      .filter((x) => RANURAS_AHORRO.has(`${x.comida}.${x.ranura}`));
    // Cambio doble: la cena sin porción adicional de proteína y el almuerzo con proteína vegetal.
    const sinPorcion = xs.find((x) => x.comida === 'cena' && x.ranura === 'proteina' && x.opcion === 'sin_porcion');
    const dobles = sinPorcion ? xs.filter((x) => x.comida === 'almuerzo' && x.ranura === 'proteina' && PROTEINA_VEGETAL.has(x.opcion)).map((x) => [sinPorcion, x]) : [];
    for (const cs of [...xs.map((x) => [x]), ...dobles]) {
      let c = cs.reduce((a, x) => aplicarCambio(a, x), d);
      if (cs[0].ranura === 'tipo') c = ajustarCena(c, dia, hogar);
      if (legumbreRepetida(c) || (soyaFuera(c, dia) && !soyaFuera(d, dia)) || diaExcluido(c)) continue;
      const k = costoDia(c, dia, hogar);
      if (k > costo * 0.99 || (best && k >= best.k)) continue;
      if (faltante(c, dia, hogar) > 0) continue;
      if (valorNotaDia(c, dia, hogar) < notaMin) continue;
      best = { c, k };
    }
    if (!best) break;
    d = best.c; costo = best.k;
  }
  return d;
}

// Hasta `pasos` cambios de una opción, cada vez el que más acerca a cumplir.
function acercar(d0, dia, hogar, excluir, pasos) {
  let d = d0;
  let falta = faltante(d, dia, hogar);
  for (let i = 0; i < pasos && falta > 0; i++) {
    const ops = cambiosDe(d, { conPlato: false, conTipo: false, excluir }).map((x) => aplicarCambio(d, x));
    const m = mejor(ops, dia, hogar);
    if (m.day && m.falta < falta) { d = m.day; falta = m.falta; continue; }
    // Atascado (ningún cambio solo acerca): se prueban dos cambios a la vez, desde los 6 que menos alejan
    // (p. ej., cambiar la legumbre para que la proteína pueda pasar a esa legumbre).
    const dos = parDeCambios(ops, dia, hogar, excluir, falta);
    if (!dos) break;
    d = dos.day; falta = dos.falta;
  }
  return { d, falta };
}

// Al pasar la cena a otro tipo (sus opciones por defecto), hasta CENA_PASOS cambios de la cena, cada vez
// el que más acerca a cumplir (con la mejor nota al empatar): el editor y la reparación parten de ahí.
const CENA_PASOS = 5;
export function ajustarCena(day, dia, hogar) {
  let d = quitarExcluidas(day, dia, hogar, ['cena']);
  let falta = faltante(d, dia, hogar);
  for (let i = 0; i < CENA_PASOS && falta > 0; i++) {
    const ops = cambiosDe(d, { conPlato: false, conTipo: false }).filter((x) => x.comida === 'cena').map((x) => aplicarCambio(d, x));
    const m = mejor(ops.filter((x) => !diaExcluido(x)), dia, hogar);
    if (!m.day || m.falta >= falta) break;
    d = m.day; falta = m.falta;
  }
  return d;
}

// Cada ranura con algo excluido pasa a la opción permitida que deja el día más cerca de cumplir.
function quitarExcluidas(day, dia, hogar, comidas = COMIDAS) {
  let d = day;
  for (const c of comidas) {
    for (const r of ranurasDe(c, d)) {
      const sel = seleccionDe(c, d)[r.id];
      if (!seleccionExcluida(r, sel)) continue;
      const ops = candidatos(r, sel).map((id) => aplicarCambio(d, { comida: c, ranura: r.id, opcion: id }));
      if (ops.length) d = mejor(ops, dia, hogar).day;
    }
  }
  return d;
}

export function repararDia(day, dia, hogar) {
  let d = quitarExcluidas(day, dia, hogar);
  // El pescado que el hogar sí come se queda: lo pide la regla semanal de omega-3.
  const pescado = !sinPescado() && ALIMENTOS_EXCLUIDOS.pescado.includes(d.almuerzo.ranuras.proteina);
  const excluir = pescado ? { comida: 'almuerzo', ranura: 'proteina' } : null;
  let falta;
  ({ d, falta } = acercar(d, dia, hogar, excluir, PASOS));
  // Sin llegar con el tazón: se prueba la cena salada, ya ajustada, y se sigue desde ella si acerca más.
  if (falta > 0 && tipoCena(d) === 'tazon') {
    const sal = ajustarCena(aplicarCambio(d, { comida: 'cena', ranura: 'tipo', opcion: 'salada' }), dia, hogar);
    if (!diaExcluido(sal) && faltante(sal, dia, hogar) < falta) ({ d, falta } = acercar(sal, dia, hogar, excluir, PASOS / 2));
  }
  if (falta === 0 && exclusiones().includes('suplementos')) d = abaratar(d, dia, hogar, excluir);
  return d;
}

// La cena del tipo que prefiere el hogar para ese día (Ajustes → «Cenas»), ya ajustada.
export function conTipoPreferido(day, dia, hogar) {
  const t = tipoPreferido(dia);
  return tipoCena(day) === t ? day : ajustarCena(aplicarCambio(day, { comida: 'cena', ranura: 'tipo', opcion: t }), dia, hogar);
}

let HOGAR = null;
export function setHogarExclusiones(hogar) { HOGAR = hogar; }

const cache = new Map();
setReparador((day, dia, modo) => {
  if (!HOGAR?.length) return day;
  const r = reparto();
  const key = `${dia}|${modo}|${claveExclusiones()}|${cenasPreferidas()}|${claveHogar(HOGAR)}|${r.desayuno},${r.almuerzo},${r.cena}`;
  let d = cache.get(key);
  if (!d) {
    d = conTipoPreferido(day, dia, HOGAR);
    // Con la cena preferida el día puede quedar sin cumplir aunque no haya exclusiones: también se repara.
    if (claveExclusiones() || faltante(d, dia, HOGAR) > 0) d = repararDia(d, dia, HOGAR);
    if (cache.size > 500) cache.clear();
    cache.set(key, d);
  }
  return d;
});

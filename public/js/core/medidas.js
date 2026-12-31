// Cantidades en medidas de cocina (vista sencilla): «¾ taza», «2 cdas.», «1 palma», «1½ tajadas».
// Funciones puras; los gramos por medida están en data/medidas.js.

import { MEDIDAS } from '../data/medidas.js';

const FR = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
// Taza: entero más la fracción más cercana (cuartos y tercios), al menos ¼.
function tazas(x) {
  const v = Math.max(0.25, x);
  let ent = Math.floor(v);
  let best = FR[0];
  for (const f of FR) if (Math.abs(f[0] - (v - ent)) < Math.abs(best[0] - (v - ent))) best = f;
  if (best[0] === 1) { ent += 1; best = FR[0]; }
  const n = `${ent || ''}${best[1]}` || '¼';
  return `${n} ${ent + best[0] > 1 ? 'tazas' : 'taza'}`;
}
// De a media, al menos media: «½ palma», «1 palma», «1½ palmas».
function medios(x, [uno, varios]) {
  const v = Math.max(0.5, Math.round(x * 2) / 2);
  const ent = Math.floor(v);
  const n = `${ent || ''}${v - ent ? '½' : ''}`;
  return `${n} ${v > 1 ? varios : uno}`;
}

// g: gramos (o ml) tal como se muestran; crudo: si son gramos en crudo de algo que se cocina.
// Devuelve el texto o null si el alimento no tiene medida de cocina.
export function medidaCasera(foodId, g, { crudo = false } = {}) {
  const m = MEDIDAS[foodId];
  if (!m || !(g > 0)) return null;
  if (m.palma) return medios(g / (crudo && m.palmaCrudo ? m.palmaCrudo : m.palma), ['palma', 'palmas']);
  if (m.punado) return medios(g / m.punado, ['puñado', 'puñados']);
  if (m.tajada) return medios(g / m.tajada, ['tajada', 'tajadas']);
  if (m.unidad) return medios(g / m.unidad, m.nombre);
  const taza = crudo && m.tazaCrudo ? m.tazaCrudo : m.taza;
  const cda = m.cda ?? taza / 16;
  if (taza && !m.soloCda && g / taza >= 0.22) return tazas(g / taza);
  const cdas = g / cda;
  if (cdas >= 0.9) return medios(cdas, ['cda.', 'cdas.']);
  return medios(cdas * 3, ['cdta.', 'cdtas.']);
}

// Unidades en palabras: «1 unidad», «2 unidades», «½ unidad», «1 mediano», «2 pequeños».
// Por debajo de media unidad, «¼» (¼ de tortilla o de arepa en una mezcla).
export function unidadesCasera(q) {
  const v = q.u < 0.375 ? 0.25 : Math.round(q.u * 2) / 2;
  const ent = Math.floor(v);
  const n = v === 0.25 ? '¼' : `${ent || ''}${v - ent ? '½' : ''}` || '½';
  if (q.tam) return `${n} ${q.tam === 'mediano' ? (v > 1 ? 'medianos' : 'mediano') : (v > 1 ? 'pequeños' : 'pequeño')}`;
  return `${n} ${v > 1 ? 'unidades' : 'unidad'}`;
}

// Cantidades en medidas de cocina (vista sencilla): «¾ taza», «2 cdas.», «1 palma», «1½ tajadas».
// Funciones puras; los gramos por medida están en data/medidas.js.

import { MEDIDAS } from '../data/medidas.js';

const FR = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
// Con «arriba» (totales para cocinar) se redondea hacia arriba, para que no falte: se toleran 2 % de
// menos en la medida mostrada antes de subir al siguiente escalón.
const TOL = 0.02;
// Taza: entero más la fracción más cercana (cuartos y tercios), al menos ¼; con arriba, la que la cubre.
function tazas(x, arriba = false) {
  const v = Math.max(0.25, x);
  let ent = Math.floor(v);
  let best = FR[0];
  if (arriba) best = FR.find((f) => ent + f[0] >= v * (1 - TOL)) ?? FR[FR.length - 1];
  else for (const f of FR) if (Math.abs(f[0] - (v - ent)) < Math.abs(best[0] - (v - ent))) best = f;
  if (best[0] === 1) { ent += 1; best = FR[0]; }
  const n = `${ent || ''}${best[1]}` || '¼';
  return `${n} ${ent + best[0] > 1 ? 'tazas' : 'taza'}`;
}
// De a media, al menos media: «½ palma», «1 palma», «1½ palmas».
function medios(x, [uno, varios], arriba = false) {
  const v = Math.max(0.5, (arriba ? Math.ceil(x * 2 * (1 - TOL)) : Math.round(x * 2)) / 2);
  const ent = Math.floor(v);
  const n = `${ent || ''}${v - ent ? '½' : ''}`;
  return `${n} ${v > 1 ? varios : uno}`;
}

function cdasEnTazas(n) {
  const cuartos = Math.floor((n + 1) / 4); // con 2 de diferencia, «y 2 cdas.» (no «menos 2»)
  // (con n ya redondeado hacia arriba, el resultado cubre lo pedido)
  const r = n - 4 * cuartos;
  const t = tazas(cuartos / 4);
  if (!r) return t;
  const c = `${Math.abs(r)} ${Math.abs(r) > 1 ? 'cdas.' : 'cda.'}`;
  return r > 0 ? `${t} y ${c}` : `${t} menos ${c}`;
}

// g: gramos (o ml) tal como se muestran; crudo: si son gramos en crudo de algo que se cocina.
// Devuelve el texto o null si el alimento no tiene medida de cocina.
export function medidaCasera(foodId, g, { crudo = false, arriba = false } = {}) {
  const m = MEDIDAS[foodId];
  if (!m || !(g > 0)) return null;
  const md = (x, nombres) => medios(x, nombres, arriba);
  if (m.palma) return md(g / (crudo && m.palmaCrudo ? m.palmaCrudo : m.palma), ['palma', 'palmas']);
  if (m.punado) return md(g / m.punado, ['puñado', 'puñados']);
  if (m.tajada) return md(g / m.tajada, ['tajada', 'tajadas']);
  if (m.unidad) return md(g / m.unidad, m.nombre);
  if (m.envase && g >= m.envase[0] / 2) return md(g / m.envase[0], m.envase.slice(1));
  if (m.pieza && g >= m.pieza[0] * 0.2) {
    const x = g / m.pieza[0];
    if (x < (arriba ? 0.25 * (1 + TOL) : 0.375)) return `¼ de ${m.pieza[1]}`;
    return md(x, m.pieza.slice(1));
  }
  const taza = crudo && m.tazaCrudo ? m.tazaCrudo : m.taza;
  const cda = m.cda ?? taza / 16;
  if (taza && !m.soloCda && g / taza >= 0.22) return tazas(g / taza, arriba);
  const cdas = g / cda;
  // Hasta 10 cucharadas, en cucharadas (una sola medida: «9 cdas.», no «½ taza y 1 cda.»); desde ahí, en
  // tazas: contar 15 cucharadas no es práctico. 1 taza = 16 cdas.; se redondea al cuarto de taza y se ajusta
  // con hasta 2 cucharadas: «1 taza menos 1 cda.».
  if (cdas >= 10.5) return cdasEnTazas(arriba ? Math.ceil(cdas * (1 - TOL)) : Math.round(cdas));
  if (cdas >= 0.9) return md(cdas, ['cda.', 'cdas.']);
  return md(cdas * 3, ['cdta.', 'cdtas.']);
}

// Gramos de la medida que se cuenta de a media (palma, puñado, tajada, unidad) o null si el alimento se mide
// en tazas, cucharadas, envases o piezas. Sirve para que un total sea la suma de lo que se sirve.
export function gramosPorConteo(foodId) {
  const m = MEDIDAS[foodId];
  if (!m) return null;
  return m.palma ?? m.punado ?? m.tajada ?? m.unidad ?? null;
}
// Lo que muestra un plato, en medias unidades (como medios() sin «arriba»): al menos media.
export const mediasServidas = (x) => Math.max(0.5, Math.round(x * 2) / 2);

// Unidades en palabras: «1 unidad», «2 unidades», «½ unidad», «1 mediano», «2 pequeños».
// Por debajo de media unidad, «¼» (¼ de tortilla o de arepa en una mezcla).
export function unidadesCasera(q, { arriba = false } = {}) {
  const v = q.u < 0.375 && !(arriba && q.u > 0.25 * (1 + TOL)) ? 0.25 : (arriba ? Math.max(0.5, Math.ceil(q.u * 2 * (1 - TOL))) : Math.round(q.u * 2)) / 2;
  const ent = Math.floor(v);
  const n = v === 0.25 ? '¼' : `${ent || ''}${v - ent ? '½' : ''}` || '½';
  if (q.tam) return `${n} ${q.tam === 'mediano' ? (v > 1 ? 'medianos' : 'mediano') : (v > 1 ? 'pequeños' : 'pequeño')}`;
  return `${n} ${v > 1 ? 'unidades' : 'unidad'}`;
}

// Tabla de nutrientes de una persona (core/informe.js): en la hoja de la nota y en el informe para la
// nutricionista. Cifras con su meta y el % cumplido; lo bajo o alto, marcado con palabras (no solo color).

import { h } from './dom.js';
import { GRUPOS_INFORME, redondeo, informeNutrientes, proteinaPersona, cenasSaladas } from '../core/informe.js';
import { perfilDe } from '../data/targets.js';
import { reparto } from '../core/portions.js';
import { COMIDAS, COMIDA_NOMBRE, MODO_NOMBRE } from '../core/menu.js';
import { ACTIVIDAD_NOMBRE, OBJETIVO_NOMBRE } from '../core/calorias.js';
import { EXCLUSION_NOMBRE, exclusiones } from '../data/exclusiones.js';
import { etiquetaSemana } from '../core/week.js';

const ESTADO_TXT = { bajo: 'bajo', alto: 'alto', ok: '' };

export function tablaNutrientes(filas, { caption } = {}) {
  const cuerpo = [];
  for (const g of GRUPOS_INFORME) {
    const fs = filas.filter((f) => f.grupo === g.id);
    if (!fs.length) continue;
    cuerpo.push(h('tbody', {},
      h('tr', { class: 'nutr-grupo' }, h('th', { scope: 'colgroup', colspan: '4', text: g.nombre })),
      fs.map((f) => h('tr', { class: f.estado !== 'ok' ? `nutr-${f.estado}` : '' },
        h('th', { scope: 'row', text: f.nombre }),
        h('td', { class: 'nutr-num' }, `${redondeo(f.valor)} ${f.unidad}`,
          f.energia !== null && f.clave !== 'kcal' ? h('span', { class: 'nutr-sub', text: `${Math.round(f.energia)} % energía` }) : null),
        h('td', { class: 'nutr-meta', text: f.metaTxt }),
        h('td', { class: 'nutr-num nutr-pct' }, f.pct !== null ? `${Math.round(f.pct)} %` : '',
          f.estado !== 'ok' ? h('span', { class: 'nutr-estado', text: ESTADO_TXT[f.estado] }) : null)))));
  }
  return h('div', { class: 'tabla-scroll' },
    h('table', { class: 'tabla-nutrientes' },
      caption ? h('caption', { class: 'sr-only', text: caption }) : null,
      h('thead', {}, h('tr', {},
        h('th', { scope: 'col', text: 'Nutriente' }), h('th', { scope: 'col', class: 'nutr-num', text: 'Aporta' }),
        h('th', { scope: 'col', text: 'Meta' }), h('th', { scope: 'col', class: 'nutr-num', text: '% meta' }))),
      cuerpo));
}

export const NOTA_INFORME = 'Cifras del menú (las comidas fuera de casa cuentan como la del menú), con la sal de cocina (2 g por persona al día) y sin suplementos salvo el prenatal. Metas: ingestas de referencia del IOM (EE. UU.) por edad, género, embarazo o lactancia; energía según las calorías de la persona. «Bajo»: menos del 90 % de la meta; «alto»: pasa el límite.';

// ── Informe para la nutricionista (se imprime con el menú: ui/menu-print.js) ─────────────────────────
const EDAD_TXT = { '4-8': '4 a 8', '9-13': '9 a 13', '14-18': '14 a 18', '19-50': '19 a 50', '51-70': '51 a 70', '71+': '71 o más' };
const EMBARAZO_TXT = { embarazo1: 'embarazo (1.er trim.)', embarazo2: 'embarazo (2.º trim.)', embarazo3: 'embarazo (3.er trim.)', lactancia: 'lactancia' };
const DIAS_TXT = { lun: 'Lu', mar: 'Ma', mie: 'Mi', jue: 'Ju', vie: 'Vi', sab: 'Sa', dom: 'Do' };

// Proteína por comida y por origen (media diaria de la semana): muestra cómo se cumple la meta sin
// polvos o con la cena salada, y cuánto depende de ellos.
const g0 = (x) => `${Math.round(x)} g`;
export function tablaProteina(app, hogar) {
  const filas = hogar.map((p, i) => ({ nombre: p.nombre || `Persona ${i + 1}`, ...proteinaPersona(app.dias(), hogar, p) }));
  const saladas = cenasSaladas(app.dias());
  return h('div', { class: 'imp-proteina', 'data-fk': 'informe-proteina' },
    h('h2', { class: 'imp-informe-sub', text: 'Proteína por comida y por origen (media diaria de la semana)' }),
    h('div', { class: 'tabla-scroll' }, h('table', { class: 'tabla-nutrientes tabla-proteina' },
      h('thead', {}, h('tr', {}, ['Persona', 'Desayuno', 'Almuerzo', 'Cena', 'Total', 'Animal', 'Vegetal', 'Polvos']
        .map((t, j) => h('th', { scope: 'col', class: j ? 'nutr-num' : '', text: t })))),
      h('tbody', {}, filas.map((f) => h('tr', {},
        h('th', { scope: 'row', text: f.nombre }),
        ...['desayuno', 'almuerzo', 'cena'].map((c) => h('td', { class: 'nutr-num', text: g0(f.comidas[c]) })),
        h('td', { class: 'nutr-num', text: g0(f.total) }),
        ...['animal', 'vegetal', 'polvos'].map((o) => h('td', { class: 'nutr-num', text: g0(f.origen[o]) }))))))),
    h('p', { class: 'imp-pie', text: `Polvos: proteína vegetal y bebidas en polvo (fortificadas). Vegetal: legumbres, soya texturizada, cereales, semillas y verduras. Cenas saladas esta semana: ${saladas} de 7.` }));
}

export function seccionInforme(app) {
  const hogar = app.hogar();
  const inf = informeNutrientes(app.dias(), hogar);
  const r = reparto();
  const filaPersona = (p, i) => {
    const pf = perfilDe(p);
    const fuera = COMIDAS.filter((c) => p.fuera?.[c]?.length).map((c) => `${COMIDA_NOMBRE[c].toLowerCase()} fuera (${p.fuera[c].map((d) => DIAS_TXT[d]).join(', ')})`);
    const otros = [
      pf.estado ? EMBARAZO_TXT[pf.estado] : null,
      p.peso ? `${p.peso} kg` : null, p.estatura ? `${p.estatura} cm` : null,
      p.peso || p.estatura ? `actividad ${ACTIVIDAD_NOMBRE[p.actividad]?.split(' (')[0].toLowerCase()}` : null,
      p.objetivo && p.objetivo !== 'mantener' ? `objetivo: ${OBJETIVO_NOMBRE[p.objetivo].toLowerCase()}` : null,
      p.protPorKg ? `proteína ${String(p.protPorKg).replace('.', ',')} g/kg` : null,
      ...(p.excluye ?? []).map((e) => EXCLUSION_NOMBRE[e].toLowerCase()), ...fuera, p.suplementos ? 'creatina 3 g/día' : null,
    ].filter(Boolean);
    return h('tr', {},
      h('th', { scope: 'row', text: p.nombre || `Persona ${i + 1}` }),
      h('td', { text: p.genero === 'M' ? 'Mujer' : 'Hombre' }),
      h('td', { text: p.anios !== null && p.anios !== undefined ? `${p.anios} años` : `sin edad (metas de ${EDAD_TXT[pf.edad]} años)` }),
      h('td', { class: 'nutr-num', text: `${p.kcal.toLocaleString('es-CO')} kcal` }),
      h('td', { text: otros.join(' · ') || '—' }));
  };
  const excl = exclusiones();
  return h('section', { class: 'imp-informe' },
    h('h1', { class: 'imp-titulo', text: `Informe para la nutricionista · ${etiquetaSemana(app.state.semana.weekId)}` }),
    h('p', { class: 'imp-sub-titulo', text: 'Datos del hogar, metas y nutrientes del menú de esta semana. Las porciones en gramos de cada día van en las páginas de porciones.' }),
    h('h2', { class: 'imp-informe-sub', text: 'Hogar' }),
    h('table', { class: 'tabla-nutrientes tabla-hogar' },
      h('thead', {}, h('tr', {}, ['Persona', 'Género', 'Edad', 'Energía', 'Otros datos'].map((t) => h('th', { scope: 'col', text: t })))),
      h('tbody', {}, hogar.map(filaPersona))),
    h('p', { class: 'imp-informe-ajustes', text: [
      `Menú inicial: ${MODO_NOMBRE[app.state.config.menuInicial] ?? '—'}`,
      `Reparto de la energía: desayuno ${Math.round(r.desayuno * 100)} %, almuerzo ${Math.round(r.almuerzo * 100)} %, cena ${Math.round(r.cena * 100)} %`,
      `Excluido para todo el hogar: ${excl.length ? excl.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ') : 'nada'}`,
    ].join(' · ') }),
    tablaProteina(app, hogar),
    h('h2', { class: 'imp-informe-sub', text: 'Nutrientes por persona (media diaria de la semana)' }),
    h('div', { class: 'imp-informe-personas' }, inf.map((x) => h('div', { class: 'imp-informe-persona' },
      h('h3', { text: x.nombre }), tablaNutrientes(x.filas, { caption: `Nutrientes de ${x.nombre}` })))),
    h('p', { class: 'imp-pie', text: `${NOTA_INFORME} Composición de los alimentos: USDA FoodData Central (SR Legacy). Energía: Mifflin-St Jeor (adultos) y energía estimada del IOM (4 a 18 años).` }));
}

// Insignia de nota y hoja de detalle (§7A, §10). Las cifras de nutrientes van plegadas, por persona.

import { h, sr, icon } from './dom.js';
import { mostrar, notaDia, notaSemana, plantasSemana } from '../core/score.js';
import { VARIEDAD } from '../data/nutrients.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { abrirHoja } from './sheet.js';
import { informeNutrientes } from '../core/informe.js';
import { tablaNutrientes, NOTA_INFORME } from './informe-view.js';

export const TEXTO_INFO = 'Las cantidades y la nota dependen de cada persona: calorías, género, edad (desde 4 años), embarazo o lactancia y, si entrena, proteína por kg. El sodio incluye 2 g de sal de cocina por persona al día.';

export function letraDe(nota) { return mostrar(nota); }

// Insignia: círculo con la letra y número al lado. Si onClick, es un botón. etiqueta: texto visible
// sobre el número («Semana», «Jueves») para distinguir la nota de la semana de la del día.
export function insignia(nota, { onClick, fk, label, pequena = false, etiqueta = null, semana = false } = {}) {
  const { numero, letra } = mostrar(nota);
  const num = h('span', { class: 'insignia-num', 'aria-hidden': 'true', text: String(numero) });
  const contenido = [
    h('span', { class: `insignia-letra nota-${letra}`, 'aria-hidden': 'true', text: letra }),
    pequena ? null : etiqueta
      ? h('span', { class: 'insignia-texto', 'aria-hidden': 'true' }, h('span', { class: 'insignia-etiqueta' }, etiqueta), num)
      : num,
    sr(`${label ? `${label}: ` : ''}nota ${letra}, ${numero}`),
  ];
  const cls = `insignia ${pequena ? 'insignia-pequena' : ''} ${semana ? 'insignia-semana' : ''}`.trim();
  if (!onClick) return h('span', { class: cls }, contenido);
  return h('button', { type: 'button', class: `${cls} insignia-boton`, 'data-fk': fk, onclick: onClick }, contenido);
}

// Nombres en palabras de casa (la tabla de cifras conserva los técnicos).
const NOMBRE_CASA = { 'omega-3 (EPA y DHA)': 'omega-3 de pescado', 'omega-3 vegetal (ALA)': 'omega-3 de semillas', 'energía': 'calorías' };
const casa = (n) => NOMBRE_CASA[n] ?? n;
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Qué alimentos lo dan (o qué hacer si se pasa): una pista fija por nutriente, sin tocar los datos.
const PISTA = {
  bajo: {
    'omega-3 (EPA y DHA)': 'Lo da el pescado, como sardina, atún o salmón; sin pescado, un suplemento de algas (consulta al médico).',
    'omega-3 vegetal (ALA)': 'Lo dan la chía, la linaza y las nueces.',
    'vitamina D': 'La dan el huevo, el pescado y la leche fortificada, y un rato de sol al día.',
    'vitamina B12': 'La dan el huevo, la leche, el yogur, la carne y el pescado.',
    'vitamina E': 'La dan las almendras, las semillas de girasol y el aceite de girasol.',
    'vitamina A': 'La dan la zanahoria, la ahuyama, el mango y las hojas verdes.',
    'vitamina C': 'La dan la guayaba, la naranja, la fresa y el pimentón.',
    folato: 'Lo dan las hojas verdes y las legumbres.',
    calcio: 'Lo dan la leche, el yogur y el queso.',
    hierro: 'Lo dan los fríjoles, las lentejas, la carne y las hojas verdes; con fruta ácida se aprovecha mejor.',
    zinc: 'Lo dan la carne, las semillas de calabaza y las legumbres.',
    magnesio: 'Lo dan las semillas, las legumbres y la avena.',
    potasio: 'Lo dan el banano, la papa, las legumbres y las verduras.',
    fibra: 'La dan las legumbres, la avena, las frutas y las verduras.',
    'proteína': 'La dan el huevo, los lácteos, la carne, el pescado, las legumbres y la soya.',
    colina: 'La da sobre todo el huevo.',
    'variedad de plantas': 'Cambia frutas, verduras y semillas de un día a otro.',
  },
  alto: {
    sodio: 'Menos sal al cocinar y menos embutidos.',
    'grasa saturada': 'Menos queso, carne grasosa y mantequilla.',
    'azúcares libres': 'Menos dulces y bebidas azucaradas.',
  },
};
const pct = (desv) => { const p = Math.round(Math.abs(desv) * 100); return p < 1 ? '<1\u00a0%' : `${p}\u00a0%`; };
// «llega al 31 % de lo que necesita» / «12 % por encima del límite».
const cuanto = (x, dir) => (dir === 'bajo' ? `llega al ${Math.max(0, Math.round((1 + x.desv) * 100))}\u00a0% de lo que necesita` : `${pct(x.desv)} por encima del límite`);

// Lo del hogar: una línea por nutriente, con qué alimentos lo dan.
function lineasHogar(bajo, alto) {
  const items = [...bajo.map((x) => [x, 'bajo']), ...alto.map((x) => [x, 'alto'])];
  if (!items.length) return [h('p', { class: 'det-linea', text: 'Nada por mejorar' })];
  return [h('ul', { class: 'det-faltas', 'data-fk': 'det-faltas' }, items.map(([x, dir]) => h('li', {},
    h('strong', { text: `${mayus(casa(x.nombre))}: ` }), `${cuanto(x, dir)}.`,
    PISTA[dir][x.nombre] ? h('span', { class: 'det-pista', text: ` ${PISTA[dir][x.nombre]}` }) : null)))];
}

// Lo de una persona, corto (las pistas ya están arriba): «Falta: omega-3 de pescado (41 %)…».
function textoPersona(bajo, alto) {
  const t = [];
  if (bajo.length) t.push(`Falta: ${bajo.map((x) => `${casa(x.nombre)} (llega al ${Math.max(0, Math.round((1 + x.desv) * 100))}\u00a0%)`).join(', ')}`);
  if (alto.length) t.push(`Se pasa: ${alto.map((x) => `${casa(x.nombre)} (+${pct(x.desv)})`).join(', ')}`);
  return t.join('. ') || 'Nada por mejorar';
}
const nombreP = (p, i) => p.nombre || `Persona ${i + 1}`;
const unir = (ns) => (ns.length < 2 ? ns[0] : `${ns.slice(0, -1).join(', ')} y ${ns.at(-1)}`);

// Abre la hoja de detalle de un día (dia) o de la semana (dia = null).
export function abrirDetalle(app, dia, opener) {
  const titulo = dia ? `Nota del ${DIA_NOMBRE[dia].toLowerCase()}` : 'Nota de la semana';
  abrirHoja((cuerpo) => {
    const r = dia ? notaDia(app.dias()[dia], dia, app.hogar()) : notaSemana(app.dias(), app.hogar());
    const plantas = dia ? 0 : plantasSemana(app.dias()).size;
    const informe = informeNutrientes(app.dias(), app.hogar(), dia);
    // Con todo en orden basta una línea: «Nada por mejorar» no se repite en cada persona.
    const sinNada = (x) => !x.bajoDet.length && !x.altoDet.length;
    // «Por persona»: si todos cumplen, plegado (repetiría «nota A» en cada una); si no, abierto.
    const porPersona = (plegar, nodos) => (plegar
      ? [h('details', { class: 'det-por-persona', 'data-fk': 'det-por-persona' }, h('summary', { class: 'det-sub', text: `Ver por persona (${r.personas.length} personas, todos cumplen)` }), ...nodos)]
      : [h('h3', { class: 'det-sub', text: 'Por persona' }), ...nodos]);
    const todosBien = sinNada(r) && r.personas.every(sinNada);
    // Personas con la misma nota y lo mismo por mejorar van juntas (en un hogar suelen repetirse).
    const grupos = [];
    r.personas.forEach((p, i) => {
      const clave = `${mostrar(p.nota).numero}|${textoPersona(p.bajoDet, p.altoDet)}`;
      const g = grupos.find((x) => x.clave === clave);
      if (g) g.idx.push(i); else grupos.push({ clave, idx: [i] });
    });
    cuerpo.append(
      // Primero el resultado y lo que falta; la explicación, debajo y corta.
      h('div', { class: 'det-general' }, insignia(r.nota, { label: dia ? 'Día' : 'Semana', etiqueta: dia ? DIA_NOMBRE[dia] : 'Semana', semana: !dia }), h('div', {}, todosBien ? h('p', { class: 'det-linea', 'data-fk': 'todos-cumplen', text: r.personas.length > 1 ? 'Todos cumplen: nada por mejorar' : 'Nada por mejorar' }) : null)),
      todosBien ? null : h('div', { class: 'det-lo-que-falta' }, lineasHogar(r.bajoDet, r.altoDet)),
      h('p', { class: 'det-alcance', 'data-fk': 'det-alcance', text: dia
        ? `Solo las comidas del ${DIA_NOMBRE[dia].toLowerCase()}; la nota de la semana cuenta los 7 días.`
        : `Cuenta los 7 días: la nota de cada día, más pescado (omega-3) y plantas distintas (${plantas} de ${VARIEDAD.meta} esta semana).` }),
      ...porPersona(todosBien && r.personas.length > 1, [
      dia ? null : h('p', { class: 'ayuda-texto det-sub-nota', text: 'Las cifras de cada persona son la media diaria de la semana.' }),
      h('ul', { class: 'det-personas' }, grupos.map(({ idx }) => {
        const p0 = r.personas[idx[0]];
        const nombres = idx.map((i) => nombreP(r.personas[i], i));
        return h('li', { class: 'det-persona', 'data-fk': `det-grupo-${idx.join('-')}` },
          h('div', { class: 'det-persona-cab' }, insignia(p0.nota, { pequena: true, label: unir(nombres) }),
            h('span', { class: 'det-persona-nombre', text: unir(nombres) })),
          todosBien ? null : h('p', { class: 'det-linea det-linea-persona', text: textoPersona(p0.bajoDet, p0.altoDet) }),
          // Cifras para la nutricionista o un usuario avanzado, plegadas; una tabla por persona.
          ...idx.map((i) => h('details', { class: 'det-nutrientes' },
            h('summary', { 'data-fk': `nutrientes-${i}` }, h('span', { text: idx.length > 1 ? `Cifras de ${nombreP(r.personas[i], i)}` : 'Nutrientes en cifras' }), icon('right', 'icono-mini det-nutrientes-flecha')),
            tablaNutrientes(informe[i].filas, { caption: `Nutrientes de ${nombreP(r.personas[i], i)}` }))));
      })),
      ]),
      // El método, para la nutricionista: plegado, como en la tarjeta del costo (a la vista tapaba la nota).
      h('details', { class: 'det-como', 'data-fk': 'det-como' }, h('summary', { text: 'Cómo se calcula' }),
        h('p', { class: 'texto-info', text: `${TEXTO_INFO.replace(/ El sodio incluye[^.]*\./, '')} ${NOTA_INFORME}` })),
    );
  }, { titulo, opener, clase: 'hoja-detalle' });
}

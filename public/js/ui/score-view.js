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

// «vitamina D (−57 %)»: cuánto se aleja de su meta o límite (media de las personas afectadas).
function conDesvio({ nombre, desv }) {
  const p = Math.round(Math.abs(desv) * 100);
  const txt = p < 1 ? '<1\u00a0%' : `${p}\u00a0%`;
  return `${nombre} (${desv < 0 ? '−' : '+'}${txt})`;
}

function lineaListas(bajo, alto) {
  const partes = [];
  if (bajo.length) partes.push(h('p', { class: 'det-linea' }, h('strong', { text: 'Bajo en: ' }), bajo.map(conDesvio).join(', ')));
  if (alto.length) partes.push(h('p', { class: 'det-linea' }, h('strong', { text: 'Alto en: ' }), alto.map(conDesvio).join(', ')));
  if (!partes.length) partes.push(h('p', { class: 'det-linea', text: 'Nada por mejorar' }));
  return partes;
}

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
    cuerpo.append(
      h('p', { class: 'det-alcance', text: dia
        ? `Solo las tres comidas del ${DIA_NOMBRE[dia].toLowerCase()}. La nota de la semana cuenta los 7 días.`
        : `Cuenta los 7 días: la media de las notas diarias, el omega-3 de pescado y la variedad de plantas (${plantas} distintas; meta: ${VARIEDAD.meta}). Por eso puede diferir de la nota del día.` }),
      h('div', { class: 'det-general' }, insignia(r.nota, { label: dia ? 'Día' : 'Semana', etiqueta: dia ? DIA_NOMBRE[dia] : 'Semana', semana: !dia }), h('div', {}, todosBien ? h('p', { class: 'det-linea', 'data-fk': 'todos-cumplen', text: r.personas.length > 1 ? 'Todos cumplen: nada por mejorar' : 'Nada por mejorar' }) : lineaListas(r.bajoDet, r.altoDet))),
      ...porPersona(todosBien && r.personas.length > 1, [
      dia ? null : h('p', { class: 'ayuda-texto det-sub-nota', text: 'Las cifras de cada persona son la media diaria de la semana.' }),
      h('ul', { class: 'det-personas' }, r.personas.map((p, i) => h('li', { class: 'det-persona' },
        h('div', { class: 'det-persona-cab' }, insignia(p.nota, { pequena: true, label: p.nombre || `Persona ${i + 1}` }),
          h('span', { class: 'det-persona-nombre', text: p.nombre || `Persona ${i + 1}` })),
        // Lo que tiene por mejorar, o «Nada por mejorar»: igual en la nota del día y en la de la semana.
        todosBien ? null : lineaListas(p.bajoDet, p.altoDet),
        // Cifras para la nutricionista o un usuario avanzado, plegadas.
        h('details', { class: 'det-nutrientes' },
          h('summary', { 'data-fk': `nutrientes-${i}` }, h('span', { text: 'Nutrientes en cifras' }), icon('right', 'icono-mini det-nutrientes-flecha')),
          tablaNutrientes(informe[i].filas, { caption: `Nutrientes de ${p.nombre || `Persona ${i + 1}`}` }))))),
      ]),
      // El método, para la nutricionista: plegado, como en la tarjeta del costo (a la vista tapaba la nota).
      h('details', { class: 'det-como', 'data-fk': 'det-como' }, h('summary', { text: 'Cómo se calcula' }),
        h('p', { class: 'texto-info', text: `${TEXTO_INFO.replace(/ El sodio incluye[^.]*\./, '')} ${NOTA_INFORME}` })),
    );
  }, { titulo, opener, clase: 'hoja-detalle' });
}

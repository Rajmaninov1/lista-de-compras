// Insignia de nota y hoja de detalle (§7A, §10). Única vista que nombra nutrientes; sin cifras salvo la nota.

import { h, sr } from './dom.js';
import { mostrar, notaDia, notaSemana, plantasSemana } from '../core/score.js';
import { VARIEDAD } from '../data/nutrients.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { abrirHoja } from './sheet.js';
import { verDetalles } from './detalle.js';

export const TEXTO_INFO = 'Las cantidades y la nota se calculan según el número de personas y el perfil de cada una: calorías, género, edad (desde 4 años), embarazo o lactancia y, si entrena, la meta de proteína por peso. El sodio incluye 2 g de sal de cocina por persona al día.';

export function letraDe(nota) { return mostrar(nota); }

// Insignia: círculo con la letra y número al lado. Si onClick, es un botón. etiqueta: texto visible
// sobre el número («Semana», «Jueves») para distinguir la nota de la semana de la del día.
// Vista sencilla: la nota en palabras («Bien», «Mejorable», «Revisar») y ✓ o ! en vez de la letra.
export const palabraNota = (letra) => (letra === 'A' ? 'Bien' : letra === 'B' ? 'Mejorable' : 'Revisar');
export function insignia(nota, { onClick, fk, label, pequena = false, etiqueta = null, semana = false } = {}) {
  const { numero, letra } = mostrar(nota);
  const sencillo = !verDetalles();
  const num = h('span', { class: sencillo ? 'insignia-num insignia-palabra' : 'insignia-num', 'aria-hidden': 'true', text: sencillo ? palabraNota(letra) : String(numero) });
  const contenido = [
    h('span', { class: `insignia-letra nota-${letra}`, 'aria-hidden': 'true', text: sencillo ? (letra === 'A' ? '✓' : '!') : letra }),
    pequena ? null : etiqueta
      ? h('span', { class: 'insignia-texto', 'aria-hidden': 'true' }, h('span', { class: 'insignia-etiqueta', text: etiqueta }), num)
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
    cuerpo.append(
      h('p', { class: 'det-alcance', text: dia
        ? `Solo las tres comidas del ${DIA_NOMBRE[dia].toLowerCase()}. La nota de la semana cuenta los 7 días.`
        : `Cuenta los 7 días, de lunes a domingo: la media de las notas de cada día, el omega-3 de pescado (media de la semana) y la variedad de plantas (${plantas} distintas; la meta es ${VARIEDAD.meta}). Por eso puede ser distinta de la nota del día que estás viendo.` }),
      h('div', { class: 'det-general' }, insignia(r.nota, { label: dia ? 'Día' : 'Semana', etiqueta: dia ? DIA_NOMBRE[dia] : 'Semana', semana: !dia }), h('div', {}, lineaListas(r.bajoDet, r.altoDet))),
      h('h3', { class: 'det-sub', text: 'Por persona' }),
      h('ul', { class: 'det-personas' }, r.personas.map((p, i, todas) => h('li', { class: 'det-persona' },
        h('div', { class: 'det-persona-cab' }, insignia(p.nota, { pequena: true, label: p.nombre || `Persona ${i + 1}` }),
          h('span', { class: 'det-persona-nombre', text: p.nombre || `Persona ${i + 1}` })),
        // Si nadie tiene nada por mejorar, ya lo dice la línea general: no se repite por persona.
        todas.some((x) => x.bajoDet.length || x.altoDet.length) || r.bajoDet.length || r.altoDet.length ? lineaListas(p.bajoDet, p.altoDet) : null))),
      h('p', { class: 'texto-info', text: TEXTO_INFO }),
    );
  }, { titulo, opener, clase: 'hoja-detalle' });
}

// Compartir el menú con sus porciones por WhatsApp: toda la semana o un día. Abre WhatsApp con el texto
// listo (enlace wa.me: en el teléfono abre la app; en el computador, WhatsApp Web) o lo copia.

import { h, btn, icon } from './dom.js';
import { DIAS, DIA_NOMBRE } from '../core/menu.js';
import { etiquetaSemana, diaActual } from '../core/week.js';
import { textoMenuPorciones, textoMenuPlatos, enlaceWhatsApp } from '../core/portions-text.js';
import { abrirHoja } from './sheet.js';
import { compartirTexto } from './share.js';
import { abrirImprimirMenu } from './menu-print.js';

// dia: día con el que abre la opción «Solo …» (por defecto, el día que se está viendo). Desde la tabla
// de porciones abre con ese día elegido; desde la cabecera, con toda la semana.
// La semana va solo con los platos (corta, para el chat de la familia) salvo con «Con cantidades».
let semanaConCantidades = false;
// Desde la cabecera, después de la cena (19 h) el día que sirve mandar a quien cocina es el de mañana
// (el domingo no: el lunes es de otra semana).
function diaParaCompartir(app) {
  const hoy = diaActual(app.now());
  const i = DIAS.indexOf(hoy);
  if (app.dia === hoy && app.now().getHours() >= 19 && i < DIAS.length - 1) return { dia: DIAS[i + 1], manana: true };
  return { dia: app.dia, manana: false };
}

export function abrirCompartirMenu(app, { opener, dia = null } = {}) {
  const { dia: diaSolo, manana } = dia ? { dia, manana: false } : diaParaCompartir(app);
  let alcance = dia ? 'dia' : 'semana';
  abrirHoja((cuerpo) => {
    const soloPlatos = () => alcance === 'semana' && !semanaConCantidades;
    const texto = () => (soloPlatos()
      ? textoMenuPlatos({ dias: app.dias(), hogar: app.hogar(), etiquetaSemana: etiquetaSemana(app.state.semana.weekId) })
      : textoMenuPorciones({
        dias: app.dias(), hogar: app.hogar(), diasElegidos: alcance === 'semana' ? undefined : [diaSolo],
        modo: 'cocido', etiquetaSemana: etiquetaSemana(app.state.semana.weekId),
      }));
    const vista = h('pre', { class: 'compartir-menu-vista', 'aria-label': 'Vista previa del mensaje', tabindex: '0' });
    const whatsapp = h('a', {
      class: 'btn btn-primario', target: '_blank', rel: 'noopener', 'data-fk': 'compartir-whatsapp', 'data-autofocus': '',
    }, icon('share'), h('span', { class: 'btn-text', text: 'Abrir WhatsApp' }));
    const seg = (id, label) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(alcance === id), 'data-fk': `compartir-${id}`,
      onclick: (e) => {
        alcance = id;
        for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
        pintar();
      },
    }, label);
    const ayuda = h('p', { class: 'texto-ayuda' });
    const conCant = h('input', {
      type: 'checkbox', id: 'compartir-cantidades', 'data-fk': 'compartir-cantidades', checked: semanaConCantidades,
      onchange: (e) => { semanaConCantidades = e.target.checked; pintar(); },
    });
    const filaCant = h('label', { class: 'compartir-cantidades', for: 'compartir-cantidades' }, conCant, ' Con cantidades (mensaje largo)');
    const pintar = () => {
      const t = texto();
      vista.textContent = t;
      whatsapp.href = enlaceWhatsApp(t);
      filaCant.hidden = alcance !== 'semana';
      ayuda.textContent = soloPlatos()
        ? 'Los platos de cada día, para el chat de la familia. Las cantidades de cada persona van al compartir un día.'
        : 'Cada comida trae lo que se sirve a cada persona (cocido) y lo que se prepara todo junto (en crudo), para mandarlo a quien cocina.';
    };
    cuerpo.append(h('div', { class: 'compartir-menu-opciones' },
      h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Qué compartir' },
        seg('semana', 'Toda la semana'), seg('dia', manana ? `Mañana (${DIA_NOMBRE[diaSolo].toLowerCase()})` : `Solo el ${DIA_NOMBRE[diaSolo].toLowerCase()}`)),
      filaCant, ayuda),
      vista,
      h('div', { class: 'compartir-menu-acciones' }, whatsapp,
        btn('Copiar texto', {
          icon: 'copy', attrs: { 'data-fk': 'compartir-copiar' },
          onClick: () => compartirTexto(texto(), { titulo: 'Menú y porciones', avisoCopiado: 'Menú copiado', etiqueta: 'Texto del menú', preferirCopiar: true }),
        }),
        btn('Imprimir…', { icon: 'print', attrs: { 'data-fk': 'compartir-imprimir' }, onClick: () => abrirImprimirMenu(app, { dia: alcance === 'dia' ? diaSolo : null }) })));
    pintar();
  }, { titulo: 'Compartir el menú', opener });
}

// Compartir el menú con sus porciones por WhatsApp: toda la semana o un día. Abre WhatsApp con el texto
// listo (enlace wa.me: en el teléfono abre la app; en el computador, WhatsApp Web) o lo copia.

import { h, btn, icon } from './dom.js';
import { DIA_NOMBRE } from '../core/menu.js';
import { etiquetaSemana } from '../core/week.js';
import { textoMenuPorciones, enlaceWhatsApp } from '../core/portions-text.js';
import { abrirHoja } from './sheet.js';
import { compartirTexto } from './share.js';
import { abrirImprimirMenu } from './menu-print.js';

// dia: día con el que abre la opción «Solo …» (por defecto, el día que se está viendo). Desde la tabla
// de porciones abre con ese día elegido; desde la cabecera, con toda la semana.
export function abrirCompartirMenu(app, { opener, dia = null } = {}) {
  const diaSolo = dia || app.dia;
  let alcance = dia ? 'dia' : 'semana';
  abrirHoja((cuerpo) => {
    const texto = () => textoMenuPorciones({
      dias: app.dias(), hogar: app.hogar(), diasElegidos: alcance === 'semana' ? undefined : [diaSolo],
      modo: 'cocido', etiquetaSemana: etiquetaSemana(app.state.semana.weekId),
    });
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
    const pintar = () => {
      const t = texto();
      vista.textContent = t;
      whatsapp.href = enlaceWhatsApp(t);
    };
    cuerpo.append(h('div', { class: 'compartir-menu-opciones' },
      h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Qué compartir' },
        seg('semana', 'Toda la semana'), seg('dia', `Solo el ${DIA_NOMBRE[diaSolo].toLowerCase()}`)),
      h('p', { class: 'texto-ayuda', text: 'Las porciones van en peso cocido, que es lo que se come. Para preparar en crudo, usa la tabla de porciones o la lista de compras.' })),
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

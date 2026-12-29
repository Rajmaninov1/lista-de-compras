// Copiar la configuración a otro dispositivo (Ajustes y bienvenida): «Copiar configuración» comparte
// un texto con un código; «Pegar configuración» lo lee, muestra qué trae y lo aplica (con deshacer).

import { h, btn } from './dom.js';
import { etiquetaSemana } from '../core/week.js';
import { textoConfig, leerTextoConfig } from '../core/config-share.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { compartirTexto } from './share.js';

export function copiarConfiguracion(app) {
  const texto = textoConfig(app.state, etiquetaSemana(app.state.semana.weekId));
  return compartirTexto(texto, { titulo: 'Configuración', avisoCopiado: 'Configuración copiada', etiqueta: 'Texto de la configuración' });
}

// enBienvenida: se aplica sin entrada en la pila de deshacer y termina la bienvenida (alAplicar).
export function abrirPegarConfiguracion(app, { opener, enBienvenida = false, alAplicar } = {}) {
  abrirHoja((cuerpo) => {
    let leido = null;
    const ta = h('textarea', {
      class: 'texto-copiar', rows: '8', 'aria-label': 'Texto de la configuración', 'data-autofocus': '', 'data-fk': 'pegar-config-texto',
      placeholder: 'Pega aquí el texto que copiaste en el otro dispositivo…', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
    });
    const estado = h('p', { class: 'pegar-estado', role: 'status', 'aria-live': 'polite' });
    const aplicar = btn('Aplicar configuración', {
      cls: 'btn-primario', attrs: { disabled: true, 'data-fk': 'pegar-config-aplicar' },
      onClick: () => {
        if (!leido?.ok) return;
        const datos = leido;
        cerrarHoja();
        app.commit((st) => S.importarConfig(st, datos), 'Pegar configuración', enBienvenida ? { sinPila: true } : {
          aviso: datos.semanaOtra ? 'Configuración aplicada (el menú era de otra semana: no se copió)' : 'Configuración aplicada',
        });
        alAplicar?.();
      },
    });
    const revisar = () => {
      const t = ta.value.trim();
      leido = t ? leerTextoConfig(t, app.state.semana.weekId) : null;
      estado.className = `pegar-estado${leido && !leido.ok ? ' pegar-error' : ''}`;
      if (!leido) estado.textContent = '';
      else if (!leido.ok) estado.textContent = leido.error;
      else {
        estado.textContent = `Trae: ${leido.resumen}.${leido.semanaOtra ? ' El menú es de otra semana: se copia todo lo demás.' : ''} Reemplaza la configuración de este dispositivo; las casillas de la lista se conservan.`;
      }
      aplicar.disabled = !leido?.ok;
    };
    ta.addEventListener('input', revisar);
    cuerpo.append(h('p', { text: 'En el otro dispositivo abre Ajustes → «Copiar configuración», envíate el texto (por ejemplo, por WhatsApp o correo) y pégalo aquí.' }), ta);
    if (navigator.clipboard?.readText) {
      cuerpo.append(btn('Pegar desde el portapapeles', {
        attrs: { 'data-fk': 'pegar-config-portapapeles' },
        onClick: async () => {
          try { ta.value = await navigator.clipboard.readText(); revisar(); } catch { estado.textContent = 'No se pudo leer el portapapeles: pega el texto en el cuadro (mantén pulsado o Ctrl+V).'; }
        },
      }));
    }
    cuerpo.append(estado, h('div', { class: 'pegar-acciones' }, aplicar));
  }, { titulo: 'Pegar configuración', opener });
}

// Sección de Ajustes.
export function seccionCopiarConfig(app) {
  return h('section', { class: 'copiar-config', 'aria-labelledby': 'copiar-config-titulo' },
    h('h2', { class: 'ajustes-sub', id: 'copiar-config-titulo', text: 'Usar en otro dispositivo' }),
    h('p', { class: 'texto-ayuda', text: 'Copia el hogar, el menú inicial, el reparto y el menú de esta semana como un texto, y pégalo en otro teléfono o computador. Las casillas de la lista no se copian.' }),
    h('div', { class: 'copiar-config-botones' },
      btn('Copiar configuración', { icon: 'share', onClick: () => copiarConfiguracion(app), attrs: { 'data-fk': 'copiar-config' } }),
      btn('Pegar configuración', { icon: 'list', onClick: (e) => abrirPegarConfiguracion(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'pegar-config' } })));
}

// Exportar e importar con texto (Ajustes y bienvenida): «Exportar como texto» comparte el resumen
// legible y el código; «Importar desde texto» lo lee, deja elegir qué partes aplicar (el menú, el
// hogar, el menú inicial y el reparto, las preferencias) y las aplica con deshacer.

import { h, btn } from './dom.js';
import { etiquetaSemana } from '../core/week.js';
import { textoExportacion, leerTexto, PARTES } from '../core/config-share.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { compartirTexto } from './share.js';

export function exportarTexto(app) {
  const texto = textoExportacion(app.state, etiquetaSemana(app.state.semana.weekId));
  return compartirTexto(texto, { titulo: 'Menú y configuración', avisoCopiado: 'Texto copiado', etiqueta: 'Texto para exportar' });
}

const avisoImportado = (partes, datos) => {
  const nombres = PARTES.filter((p) => partes[p.id]).map((p) => p.nombre.toLowerCase());
  const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}` : nombres[0];
  return `Importado: ${lista}${partes.menu && datos.semanaOtra ? ' (aplicado a esta semana)' : ''}`;
};

// enBienvenida: se aplica sin entrada en la pila de deshacer y termina la bienvenida (alAplicar).
export function abrirImportar(app, { opener, enBienvenida = false, alAplicar } = {}) {
  abrirHoja((cuerpo) => {
    let leido = null;
    const elegidas = { menu: true, hogar: true, ajustes: true, prefs: true };
    const ta = h('textarea', {
      class: 'texto-copiar campo', rows: '7', 'aria-label': 'Texto para importar', 'data-autofocus': '', 'data-fk': 'importar-texto',
      placeholder: 'Pega aquí el texto', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
    });
    const estado = h('p', { class: 'pegar-estado', role: 'status', 'aria-live': 'polite' });
    const opciones = h('fieldset', { class: 'importar-partes', hidden: true }, h('legend', { text: '¿Qué quieres importar?' }));
    const aplicar = btn('Importar', {
      cls: 'btn-primario', attrs: { disabled: true, 'data-fk': 'importar-aplicar' },
      onClick: () => {
        if (!leido?.ok) return;
        const datos = leido;
        const partes = { ...elegidas, menu: elegidas.menu && !!datos.semana };
        cerrarHoja();
        app.commit((st) => S.importarTexto(st, datos, partes), 'Importar desde texto', enBienvenida ? { sinPila: true } : { aviso: avisoImportado(partes, datos) });
        alAplicar?.();
      },
    });
    const actualizarBoton = () => {
      aplicar.disabled = !leido?.ok || !PARTES.some((p) => elegidas[p.id] && (p.id !== 'menu' || leido.semana));
    };
    const pintarOpciones = () => {
      opciones.replaceChildren(h('legend', { text: '¿Qué quieres importar?' }));
      for (const p of PARTES) {
        const r = leido.resumenes[p.id];
        if (p.id === 'menu' && !leido.semana) continue;
        const detalle = p.id === 'menu'
          ? `${leido.semanaOtra ? `de la ${etiquetaSemana(leido.semanaOrigen).toLowerCase()}, se aplica a esta semana` : 'de esta semana'} · ${r}`
          : r;
        const cb = h('input', { type: 'checkbox', 'data-fk': `importar-${p.id}`, onchange: (e) => { elegidas[p.id] = e.currentTarget.checked; actualizarBoton(); } });
        cb.checked = elegidas[p.id];
        opciones.append(h('label', { class: 'importar-parte' }, cb,
          h('span', {}, h('span', { class: 'importar-nombre', text: p.nombre }), h('span', { class: 'importar-detalle', text: detalle.charAt(0).toUpperCase() + detalle.slice(1) }))));
      }
      opciones.hidden = false;
    };
    const revisar = () => {
      const t = ta.value.trim();
      leido = t ? leerTexto(t, app.state.semana.weekId) : null;
      estado.className = `pegar-estado${leido && !leido.ok ? ' pegar-error' : ''}`;
      estado.textContent = !leido ? '' : !leido.ok ? leido.error : 'Lo que marques reemplaza lo de este dispositivo; las casillas de la lista se conservan.';
      if (leido?.ok) pintarOpciones(); else opciones.hidden = true;
      actualizarBoton();
    };
    ta.addEventListener('input', revisar);
    cuerpo.append(h('p', { text: 'En el otro dispositivo abre Ajustes y toca «Exportar como texto», envíate el texto (por ejemplo, por WhatsApp o correo) y pégalo aquí.' }), ta);
    if (navigator.clipboard?.readText) {
      cuerpo.append(btn('Pegar desde el portapapeles', {
        attrs: { 'data-fk': 'importar-portapapeles' },
        onClick: async () => {
          try { ta.value = await navigator.clipboard.readText(); revisar(); } catch { estado.textContent = 'No se pudo leer el portapapeles: pega el texto en el cuadro (mantén pulsado o Ctrl+V).'; }
        },
      }));
    }
    cuerpo.append(opciones, estado, h('div', { class: 'pegar-acciones' }, aplicar));
  }, { titulo: 'Importar desde texto', opener });
}

// Sección de Ajustes.
export function seccionExportarImportar(app) {
  return h('section', { class: 'copiar-config', 'aria-labelledby': 'exportar-titulo' },
    h('h2', { class: 'ajustes-sub', id: 'exportar-titulo', text: 'Exportar e importar' }),
    h('p', { class: 'texto-ayuda', text: 'Pasa el menú de la semana, el hogar y los ajustes a otro teléfono o computador como un texto: expórtalo aquí y pégalo allá. Al importar eliges qué partes aplicar; las casillas de la lista no se copian.' }),
    h('div', { class: 'copiar-config-botones' },
      btn('Exportar como texto', { icon: 'share', onClick: () => exportarTexto(app), attrs: { 'data-fk': 'exportar' } }),
      btn('Importar desde texto', { icon: 'import', onClick: (e) => abrirImportar(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'importar' } })));
}

// Pasar los ajustes a otro dispositivo (Ajustes y bienvenida): «Exportar» muestra un código corto para
// copiar (o un mensaje breve para compartir); «Importar» lee el código o el mensaje completo, deja
// elegir qué partes aplicar (el menú, el hogar, los ajustes, las preferencias) y las aplica con deshacer.

import { h, btn } from './dom.js';
import { mostrarAviso } from './toast.js';
import { etiquetaSemana } from '../core/week.js';
import { textoExportacion, leerTexto, PARTES } from '../core/config-share.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { compartirTexto } from './share.js';

export async function abrirExportar(app, { opener } = {}) {
  const { texto, codigo } = await textoExportacion(app.state, etiquetaSemana(app.state.semana.weekId));
  abrirHoja((cuerpo) => {
    const ta = h('textarea', {
      class: 'texto-copiar campo codigo-exportar', readonly: true, rows: '4', 'aria-label': 'Código para importar en el otro dispositivo',
      'data-fk': 'exportar-codigo', spellcheck: 'false', onfocus: (e) => e.currentTarget.select(),
    });
    ta.value = codigo;
    const copiar = async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles');
        await navigator.clipboard.writeText(codigo);
        mostrarAviso('Código copiado. Pégalo en Importar del otro dispositivo');
      } catch {
        ta.focus(); ta.select();
        mostrarAviso('No se pudo copiar solo: el código está seleccionado, cópialo');
      }
    };
    cuerpo.append(
      h('ol', { class: 'pasos-exportar' },
        h('li', { text: 'Copia el código (o comparte el mensaje por WhatsApp o correo).' }),
        h('li', { text: 'En el otro dispositivo abre Ajustes → Importar y pégalo. Sirve el código solo o el mensaje completo, sin recortar nada.' })),
      ta,
      h('div', { class: 'pegar-acciones exportar-acciones' },
        btn('Copiar código', { icon: 'copy', cls: 'btn-primario', onClick: copiar, attrs: { 'data-fk': 'exportar-copiar', 'data-autofocus': '' } }),
        btn('Compartir mensaje', { icon: 'share', onClick: () => compartirTexto(texto, { titulo: 'Ajustes del menú', avisoCopiado: 'Mensaje copiado', etiqueta: 'Mensaje para importar' }), attrs: { 'data-fk': 'exportar-compartir' } })),
      h('p', { class: 'texto-ayuda', text: 'Lleva el menú de esta semana (con lo fijado), el hogar, los ajustes y las preferencias. Las casillas de la lista no se copian.' }));
  }, { titulo: 'Exportar ajustes', opener });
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
      placeholder: 'Pega aquí el código o el mensaje', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off',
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
    let turno = 0; // la lectura es asíncrona: solo cuenta la del último texto
    const revisar = async () => {
      const t = ta.value.trim();
      const mio = ++turno;
      const r = t ? await leerTexto(t, app.state.semana.weekId) : null;
      if (mio !== turno) return;
      leido = r;
      estado.className = `pegar-estado${leido && !leido.ok ? ' pegar-error' : ''}`;
      estado.textContent = !leido ? '' : !leido.ok ? leido.error : 'Lo que marques reemplaza lo de este dispositivo; las casillas de la lista se conservan.';
      if (leido?.ok) pintarOpciones(); else opciones.hidden = true;
      actualizarBoton();
    };
    ta.addEventListener('input', revisar);
    cuerpo.append(h('p', { text: 'En el otro dispositivo abre Ajustes → Exportar y copia el código. Pégalo aquí: sirve el código solo o el mensaje completo, sin recortar nada.' }), ta);
    if (navigator.clipboard?.readText) {
      cuerpo.append(btn('Pegar desde el portapapeles', {
        attrs: { 'data-fk': 'importar-portapapeles' },
        onClick: async () => {
          try { ta.value = await navigator.clipboard.readText(); await revisar(); } catch { estado.textContent = 'No se pudo leer el portapapeles: pega el código en el cuadro (mantén pulsado o Ctrl+V).'; }
        },
      }));
    }
    cuerpo.append(opciones, estado, h('div', { class: 'pegar-acciones' }, aplicar));
  }, { titulo: 'Importar ajustes', opener });
}

// Bloque de Ajustes (arriba, bien visible): dos botones grandes.
export function seccionExportarImportar(app) {
  return h('section', { class: 'pasar-config', 'aria-labelledby': 'exportar-titulo' },
    h('div', { class: 'pasar-config-texto' },
      h('h2', { class: 'pasar-config-titulo', id: 'exportar-titulo', text: 'Pasar a otro dispositivo' }),
      h('p', { class: 'texto-ayuda', text: 'Copia el hogar, los ajustes y el menú de la semana a otro teléfono o computador con un código corto.' })),
    h('div', { class: 'pasar-config-botones' },
      btn('Exportar', { icon: 'share', cls: 'btn-grande', onClick: (e) => abrirExportar(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'exportar' } }),
      btn('Importar', { icon: 'import', cls: 'btn-grande', onClick: (e) => abrirImportar(app, { opener: e.currentTarget }), attrs: { 'data-fk': 'importar' } })));
}

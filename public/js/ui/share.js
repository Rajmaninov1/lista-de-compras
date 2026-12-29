// Compartir un texto (lista de compras, configuración): hoja de compartir del sistema si existe;
// si no, al portapapeles; y si tampoco, una hoja con el texto seleccionado para copiarlo a mano.

import { h } from './dom.js';
import { abrirHoja } from './sheet.js';
import { mostrarAviso } from './toast.js';

export async function compartirTexto(texto, { titulo, avisoCopiado, etiqueta, preferirCopiar = false }) {
  if (navigator.share && !preferirCopiar) {
    try { await navigator.share({ title: titulo, text: texto }); return; } catch (e) {
      if (e && e.name === 'AbortError') return; // el usuario canceló
    }
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles');
    await navigator.clipboard.writeText(texto);
    mostrarAviso(avisoCopiado);
  } catch {
    abrirHoja((cuerpo) => {
      const ta = h('textarea', { class: 'texto-copiar campo', readonly: true, rows: '14', 'aria-label': etiqueta, 'data-autofocus': '' });
      ta.value = texto;
      cuerpo.append(h('p', { text: 'No se pudo copiar automáticamente. El texto ya está seleccionado.' }), ta);
      requestAnimationFrame(() => { ta.focus(); ta.select(); ta.scrollTop = 0; });
    }, { titulo: 'Copia el texto' });
  }
}

// Texto plano de la lista para compartir o copiar (§8.6). Función pura.

import { pesos } from './costs.js';

import { TENGO } from '../data/purchase.js';
import { parteValida, cantConParte } from './shopping.js';

// Lo que necesita quien compra: la cantidad y los avisos de compra («mejor en dos compras», «compra solo
// si se acabó», el tamaño de las bandejas). Fuera lo de la cocina: «se usan ~…», «faltan ~…: usa lo que
// sobró…» y cómo prepararlo (remojo, minutos al fuego); eso sigue en la app.
const DE_USO = /^(se usan|faltan) ~/;
const DE_COCINA = /remoj|hirviendo|olla|enjuaga|\bmin\b/;
export function textoParaComprar(texto) {
  let t = String(texto);
  const par = t.match(/ \(([^()]*)\)$/);
  if (par) {
    const quedan = par[1].split('; ').filter((x) => !DE_USO.test(x));
    t = t.slice(0, par.index) + (quedan.length ? ` (${quedan.join('; ')})` : '');
  }
  const i = t.indexOf(' · ');
  if (i >= 0) {
    const quedan = t.slice(i + 3).split('; ').filter((x) => !DE_COCINA.test(x));
    t = t.slice(0, i) + (quedan.length ? ` · ${quedan.join('; ')}` : '');
  }
  return t;
}

// opts: extras (cosas propias), parte («Tengo parte»), soloFaltan (sin lo marcado ni lo que ya hay en casa),
// subtitulo (p. ej. «Primera compra: lunes a miércoles»).
export function textoLista(lista, compras, tituloSemana, costos = null, { extras = [], parte = {}, soloFaltan = false, subtitulo = '' } = {}) {
  const lineas = [`Lista de compras · ${tituloSemana}${subtitulo ? ` · ${subtitulo}` : ''}`];
  if (soloFaltan) lineas.push('Solo lo que falta por comprar');
  else if (costos) lineas.push(`Costo estimado: ~${pesos(costos.compra)} a pagar (paquetes enteros${costos.enCasa ? ', sin lo que ya hay en casa' : ''})`);
  for (const g of lista) {
    const filas = [];
    for (const i of g.items) {
      const marcado = compras[i.id] !== undefined;
      if (soloFaltan && marcado) continue;
      const k = parte[i.id];
      const conParte = parteValida(i, k);
      const cant = conParte ? `${cantConParte(i, k)} (ya hay ${k} en casa)` : textoParaComprar(i.texto);
      const marca = soloFaltan ? '' : compras[i.id] === TENGO ? (i.despensa?.cubre ? '' : ' (ya en casa)') : marcado ? ' ✓' : '';
      filas.push(`• ${i.nombre}: ${cant}${marca}`);
    }
    if (filas.length) lineas.push('', g.nombre, ...filas);
  }
  const propias = extras.filter((x) => !(soloFaltan && x.hecho));
  if (propias.length) lineas.push('', 'Otras cosas', ...propias.map((x) => `• ${x.nombre}${!soloFaltan && x.hecho ? ' ✓' : ''}`));
  if (lineas.length === (soloFaltan ? 2 : 1 + (costos ? 1 : 0))) lineas.push('', 'Nada pendiente: todo está comprado.');
  return lineas.join('\n');
}

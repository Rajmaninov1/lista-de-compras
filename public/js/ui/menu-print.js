// Versión impresa del menú: la semana en una hoja horizontal (para la nevera), las porciones de cada día
// (dos por página) y, si se pide, la lista de compras al final. Se arma en #impresion, que solo se ve al
// imprimir (styles.css, body.imprimiendo-menu); Ctrl+P en la pestaña Menú imprime lo mismo.

import { h, btn } from './dom.js';
import { DIAS, DIA_NOMBRE, COMIDAS, COMIDA_NOMBRE, nombreComida } from '../core/menu.js';
import { partesComida, fijosSemana } from '../core/menu-lectura.js';
import { cambiosComida } from '../core/persona-dia.js';
import { enCasa } from '../core/household.js';
import { vispera, textoVispera } from '../core/preparacion.js';
import { etiquetaSemana } from '../core/week.js';
import { SUPLEMENTOS } from '../data/foods.js';
import { abrirHoja, cerrarHoja } from './sheet.js';
import { tablaPorciones, leyendaPorciones } from './menu-view.js';
import { renderLista } from './shopping-view.js';
import { seccionInforme } from './informe-view.js';

// Lo último elegido en la hoja (también para Ctrl+P). alcance: 'semana' | 'porciones' | 'dia'.
const opciones = { alcance: 'porciones', dia: null, modo: null, conLista: false, conInforme: false };

const nombresDe = (hogar) => hogar.map((p, i) => p.nombre || `Persona ${i + 1}`);
const fecha = (d) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });

function encabezado(app, titulo) {
  const hogar = app.hogar();
  return h('header', { class: 'imp-cab' },
    h('h1', { class: 'imp-titulo', text: titulo }),
    h('p', { class: 'imp-hogar', text: hogar.map((p, i) => `${nombresDe(hogar)[i]} (${p.kcal.toLocaleString('es-CO')} kcal)`).join(' · ') }),
    h('p', { class: 'imp-fecha', text: `Impreso el ${fecha(app.now())}` }));
}

// Lo distinto de una comida para alguien del hogar: sus cambios y quién come fuera. corto: para la tabla de
// la semana, solo lo que come en su lugar y agrupado por persona («↪ Persona 3: lentejas, champiñón»).
const sinParentesis = (t) => t.replace(/\s*\(porción adicional\)/, ' extra').replace(/\s*\([^)]*\)/g, '');
function notasComida(day, dia, hogar, c, { corto = false } = {}) {
  const nombres = nombresDe(hogar);
  const fuera = hogar.map((p, i) => (enCasa(p, dia, c) ? null : nombres[i])).filter(Boolean);
  const cambios = cambiosComida(day, dia, hogar, c, nombres);
  let lineas;
  if (corto) {
    const porQuien = new Map();
    for (const x of cambios) {
      const k = x.nombres.join(', ');
      if (!porQuien.has(k)) porQuien.set(k, []);
      porQuien.get(k).push(sinParentesis(x.a).toLowerCase());
    }
    lineas = [...porQuien].map(([k, v]) => `↪ ${k}: ${v.join(', ')}`);
  } else lineas = cambios.map((x) => `↪ ${x.texto}`);
  return [...lineas, fuera.length ? `Fuera: ${fuera.join(', ')}` : null].filter(Boolean);
}

const partes = (lst) => lst.map((p) => h('li', { class: p.principal ? 'imp-principal' : '', text: p.nombre }));

// Hoja 1: la semana en una tabla (días en columnas, comidas en filas); lo que se repite, en una fila aparte.
function hojaSemana(app) {
  const dias = app.dias();
  const hogar = app.hogar();
  const fijos = fijosSemana(dias);
  const hayFijos = COMIDAS.some((c) => fijos[c].size);
  const conSup = hogar.filter((p) => p.suplementos);
  const prep = DIAS.map((d, j) => (DIAS[j + 1] ? textoVispera(vispera(dias[DIAS[j + 1]], DIAS[j + 1], hogar)) : []));
  const hayVispera = prep.some((x) => x.length);
  return h('section', { class: 'imp-semana' },
    encabezado(app, `Menú · ${etiquetaSemana(app.state.semana.weekId)}`),
    h('table', { class: 'imp-tabla-semana' },
      h('thead', {}, h('tr', {}, h('td'), DIAS.map((d) => h('th', { scope: 'col', text: DIA_NOMBRE[d] })))),
      h('tbody', {}, COMIDAS.map((c) => h('tr', {},
        h('th', { scope: 'row', text: COMIDA_NOMBRE[c] }),
        DIAS.map((d) => {
          const day = dias[d];
          const notas = notasComida(day, d, hogar, c, { corto: true });
          return h('td', {},
            nombreComida(c, day) !== COMIDA_NOMBRE[c] ? h('p', { class: 'imp-tipo', text: 'Salada' }) : null,
            h('ul', { class: 'imp-partes' }, partes(partesComida(c, day).filter((p) => !fijos[c].has(p.ranura)))),
            notas.length ? h('ul', { class: 'imp-notas' }, notas.map((t) => h('li', { text: t }))) : null);
        }))),
        // Lo que se deja listo ese día para el siguiente (remojo, descongelar).
        hayVispera ? h('tr', { class: 'imp-fila-vispera' }, h('th', { scope: 'row' }, 'La víspera', h('span', { class: 'imp-sub', text: 'para mañana' })),
          DIAS.map((d, j) => h('td', {}, prep[j].length ? h('ul', { class: 'imp-partes' }, prep[j].map((t) => h('li', { text: t }))) : null))) : null),
      hayFijos ? h('tfoot', {}, h('tr', {}, h('th', { scope: 'row', text: 'Toda la semana' }),
        h('td', { colspan: '7' }, COMIDAS.filter((c) => fijos[c].size).map((c) => h('span', { class: 'imp-fijo' },
          h('strong', { text: `${COMIDA_NOMBRE[c]}: ` }),
          partesComida(c, dias.lun).filter((p) => fijos[c].has(p.ranura)).map((p) => p.nombre).join(' · ')))))) : null),
    conSup.length ? h('p', { class: 'imp-pie', text: `Creatina: ${SUPLEMENTOS[0].gramosDia} g al día para ${conSup.map((p) => p.nombre || `Persona ${hogar.indexOf(p) + 1}`).join(', ')}.` }) : null,
    // Para escribir a mano en la nevera; ocupa lo que quede de la hoja.
    h('div', { class: 'imp-notas-caja' }, h('span', { class: 'imp-notas-caja-titulo', text: 'Notas' })));
}

// Porciones de un día: tabla alimentos × personas (compacta) y, debajo, lo distinto por persona.
function bloqueDia(app, d, modo, { conMenu = false } = {}) {
  const day = app.dias()[d];
  const hogar = app.hogar();
  const t = tablaPorciones(day, d, hogar, modo, { compacta: true });
  const notas = COMIDAS.flatMap((c) => notasComida(day, d, hogar, c).map((x) => `${COMIDA_NOMBRE[c]}: ${x.replace(/^↪ /, '')}`));
  return h('section', { class: 'imp-dia' },
    h('h2', { class: 'imp-dia-titulo', text: DIA_NOMBRE[d] }),
    conMenu ? h('div', { class: 'imp-dia-menu' }, COMIDAS.map((c) => h('div', {},
      h('h3', { text: nombreComida(c, day) }), h('ul', { class: 'imp-partes' }, partes(partesComida(c, day)))))) : null,
    t.tabla,
    notas.length ? h('ul', { class: 'imp-notas-dia' }, notas.map((x) => h('li', { text: x }))) : null);
}

// Notas comunes de las tablas de porciones, una sola vez.
function leyendaComun(app, modo) {
  const dias = app.dias();
  const hogar = app.hogar();
  const ts = DIAS.map((d) => tablaPorciones(dias[d], d, hogar, modo, { compacta: true }));
  const junto = { hayCocido: ts.some((x) => x.hayCocido), hayFuera: ts.some((x) => x.hayFuera), conSup: ts.some((x) => x.conSup) };
  const lineas = leyendaPorciones(dias.lun, 'lun', hogar, modo, junto, { compacta: true }).filter((x) => !x.startsWith('Para quien no come'));
  return h('ul', { class: 'imp-leyenda' }, lineas.map((x) => h('li', { text: x })));
}

function armar(app, o) {
  const modo = o.modo ?? (app.state.prefs.pesoPorciones === 'cocido' ? 'cocido' : 'crudo');
  const raiz = h('div', { id: 'impresion', class: 'impresion', 'aria-hidden': 'true' });
  if (o.alcance === 'dia') {
    const d = o.dia || app.dia;
    raiz.append(h('section', { class: 'imp-un-dia' },
      encabezado(app, `${DIA_NOMBRE[d]} · ${etiquetaSemana(app.state.semana.weekId)}`),
      bloqueDia(app, d, modo, { conMenu: true }), leyendaComun(app, modo)));
  } else {
    raiz.append(hojaSemana(app));
    if (o.alcance === 'porciones') {
      // Hasta 4 personas, dos días lado a lado en hoja horizontal; con más, un día por página.
      const dos = app.hogar().length <= 4;
      const pares = dos ? [0, 2, 4, 6].map((j) => DIAS.slice(j, j + 2)) : DIAS.map((d) => [d]);
      raiz.append(h('section', { class: `imp-porciones ${dos ? 'dos-por-pagina' : ''}` },
        pares.map((ds, j) => h('div', { class: 'imp-par' },
          h('h1', { class: 'imp-titulo', text: `Porciones por persona · peso ${modo === 'crudo' ? 'en crudo (para preparar)' : 'cocido (servido)'}` }),
          h('div', { class: 'imp-par-dias' }, ds.map((d) => bloqueDia(app, d, modo))),
          j === pares.length - 1 ? leyendaComun(app, modo) : null))));
    }
  }
  // Informe para la nutricionista: hogar, metas y nutrientes de cada persona (media de la semana).
  if (o.conInforme) raiz.append(seccionInforme(app));
  if (o.conLista) {
    const vista = app.semanaVista;
    app.semanaVista = 'actual';
    const lista = h('section', { class: 'imp-lista vista-lista' });
    renderLista(app, lista);
    app.semanaVista = vista;
    raiz.append(lista);
  }
  return raiz;
}

function limpiar() {
  document.getElementById('impresion')?.remove();
  document.body.classList.remove('imprimiendo-menu');
}

// Prepara la impresión; con imprimir = false solo la deja lista (Ctrl+P ya abrió el diálogo).
export function prepararImpresion(app, o = opciones, { imprimir = true } = {}) {
  limpiar();
  document.body.append(armar(app, o));
  document.body.classList.add('imprimiendo-menu');
  if (imprimir) window.print();
}

export function configurarImpresionMenu(app) {
  window.addEventListener('beforeprint', () => {
    if (app.vista === 'menu' && !document.getElementById('impresion')) prepararImpresion(app, opciones, { imprimir: false });
  });
  window.addEventListener('afterprint', limpiar);
}

export function abrirImprimirMenu(app, { opener, dia = null, informe = false } = {}) {
  const diaSolo = dia || app.dia;
  if (informe) { opciones.conInforme = true; opciones.alcance = 'porciones'; opciones.dia = null; }
  if (dia) opciones.alcance = 'dia';
  if (opciones.alcance === 'dia') opciones.dia = diaSolo;
  opciones.modo ??= app.state.prefs.pesoPorciones === 'cocido' ? 'cocido' : 'crudo';
  abrirHoja((cuerpo) => {
    const grupoPeso = h('div', { class: 'imp-opcion' });
    const seg = (clave, valor, texto) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(opciones[clave] === valor), 'data-fk': `imp-${clave}-${valor}`,
      onclick: (e) => {
        opciones[clave] = valor;
        if (clave === 'alcance') opciones.dia = valor === 'dia' ? diaSolo : null;
        for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
        grupoPeso.hidden = opciones.alcance === 'semana';
      },
    }, texto);
    grupoPeso.append(h('p', { class: 'imp-opcion-titulo', text: 'Peso de lo que se cocina' }),
      h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Peso de lo que se cocina' },
        seg('modo', 'crudo', 'Crudo (para preparar)'), seg('modo', 'cocido', 'Cocido (servido)')));
    grupoPeso.hidden = opciones.alcance === 'semana';
    const lista = h('input', { type: 'checkbox', checked: opciones.conLista, 'data-fk': 'imp-lista', onchange: (e) => { opciones.conLista = e.target.checked; } });
    cuerpo.append(h('div', { class: 'compartir-menu-opciones' },
      h('div', { class: 'imp-opcion' },
        h('p', { class: 'imp-opcion-titulo', text: 'Qué imprimir' }),
        h('div', { class: 'segmentado segmentado-3', role: 'group', 'aria-label': 'Qué imprimir' },
          seg('alcance', 'semana', 'Solo la semana'), seg('alcance', 'porciones', 'Semana y porciones'), seg('alcance', 'dia', `Solo el ${DIA_NOMBRE[diaSolo].toLowerCase()}`)),
        h('p', { class: 'texto-ayuda', text: 'La semana va en una hoja horizontal para la nevera; las porciones, dos días por página.' })),
      grupoPeso,
      h('label', { class: 'interruptor' }, lista, h('span', { text: 'Añadir la lista de compras al final' })),
      h('label', { class: 'interruptor' },
        h('input', { type: 'checkbox', checked: opciones.conInforme, 'data-fk': 'imp-informe', onchange: (e) => { opciones.conInforme = e.target.checked; } }),
        h('span', { text: 'Añadir el informe para la nutricionista (hogar, metas y nutrientes)' }))),
    h('div', { class: 'compartir-menu-acciones' },
      btn('Imprimir', { icon: 'print', cls: 'btn-primario', attrs: { 'data-fk': 'imp-imprimir', 'data-autofocus': '' }, onClick: () => { cerrarHoja({ foco: false }); prepararImpresion(app); } })));
  }, { titulo: 'Imprimir el menú', opener });
}


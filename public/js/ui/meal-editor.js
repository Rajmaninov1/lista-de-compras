// Editor de comida (§10): diálogo modal con ranuras, estados ✅/🟡/🔒, «Sugerido», pines,
// selector de plato y la zona «Para que funcione».

import { h, icon, sr, rovingGroup, setRovingTabindex, uid } from './dom.js';
import {
  DIA_NOMBRE, COMIDA_NOMBRE, ranurasDe, seleccionDe, PLATOS, PLATO, nombreAlmuerzo, idsDe, tocarOpcion, opcionPermitida,
  TIPOS_CENA, tipoCena, aplicarCambio,
} from '../core/menu.js';
import { estadosComida, estadoOpcion, diaValido, solucionesDia, motivoDia, OK, CAMBIO, BLOQ } from '../core/compat.js';
import { sugeridos } from '../core/recommend.js';
import { costoDia, pesos } from '../core/costs.js';
import { valorNotaDia } from '../core/score.js';
import { ajustarCena } from '../core/exclusiones.js';
import * as S from '../core/state.js';
import { abrirHoja, hojaAbierta } from './sheet.js';
import { insignia } from './score-view.js';
import { etiquetaCambio, avisoNota, listaSoluciones } from './menu-view.js';

const MOTIVO = 'No combina con lo elegido hoy';
const LLENO = 'lleno'; // ranura con mezcla completa: hay que quitar un componente para elegir otro
// Texto de ayuda de una ranura con mezcla.
const ayudaMezcla = (r) => `Puedes combinar hasta ${r.mezcla.max}, en partes iguales.`;

function ordenarIds(opciones, estados, sugs) {
  const grupo = (id) => (sugs.includes(id) ? 0 : estados[id] === OK || estados[id] === null ? 1 : estados[id] === CAMBIO ? 2 : 3);
  return opciones.map((o, i) => ({ id: o.id, i, g: grupo(o.id) })).sort((a, b) => a.g - b.g || a.i - b.i).map((x) => x.id);
}

export function abrirEditor(app, dia, comida, { opener, platoAbierto = false } = {}) {
  // Estado del editor (vive mientras está abierto).
  const ed = {
    orden: {}, // clave plato|ranura → [ids] (fijo desde que se calcula)
    plegadas: {}, // clave → Set(ids) plegadas en «Ver N bloqueadas»
    verBloq: {}, // clave → bool
    platoAbierto,
    platoOrden: null,
    ambar: null, // { comida, ranura } donde se eligió una 🟡
    solPlegadas: false,
  };
  const clave = (ranura) => {
    const day = app.dias()[dia];
    return comida === 'almuerzo' ? `${day.almuerzo.plato}|${ranura}` : comida === 'cena' ? `${tipoCena(day)}|${ranura}` : ranura;
  };
  // Valor elegido de una ranura; 'plato' (almuerzo) y 'tipo' (cena) no son ranuras de la comida.
  const valorDe = (day, c, ranura) => (ranura === 'plato' ? day.almuerzo.plato : c === 'cena' && ranura === 'tipo' ? tipoCena(day) : seleccionDe(c, day)[ranura]);

  const build = (cuerpo, hoja) => {
    const day = app.dias()[dia];
    const hogar = app.hogar();
    const pendiente = !diaValido(day, dia, hogar);
    const estados = estadosComida(day, dia, hogar, comida);
    const pines = app.state.semana.fijadas[dia] || [];

    hoja.titulo.textContent = `${DIA_NOMBRE[dia]}: ${COMIDA_NOMBRE[comida].toLowerCase()}`;
    hoja.acciones.append(insignia(valorNotaDia(day, dia, hogar), { label: 'Nota del día' }));

    if (pendiente) cuerpo.append(h('p', { class: 'rotulo-pendiente', role: 'note', text: 'Este día necesita un ajuste. Las opciones sin icono lo resuelven' }));
    // Qué dice cada icono: arriba, y solo con los estados que aparecen en esta comida (se llena al final).
    const vistos = new Set();
    const leyenda = h('p', { class: 'leyenda-estados', 'data-fk': 'leyenda-estados' });
    cuerpo.append(leyenda);

    const elegir = (ranura, opcion, est) => {
      if (est === BLOQ) return;
      const actualSel = valorDe(day, comida, ranura);
      if (actualSel === opcion) return;
      const cambio = { comida, ranura, opcion };
      const tipo = comida === 'cena' && ranura === 'tipo';
      // Tras cambiar de tipo, la zona «Para que funcione» propone para el día entero (no hay «opción en ámbar»).
      if (tipo) ed.ambar = null;
      else if (est === CAMBIO) ed.ambar = { comida, ranura }; else if (ed.ambar && ed.ambar.ranura === ranura) ed.ambar = null;
      if (ranura === 'plato') { ed.platoAbierto = false; ed.platoOrden = null; }
      app.commit((st) => (tipo ? S.elegirTipoCena(st, dia, opcion) : S.elegir(st, dia, cambio)), etiquetaCambio(app, dia, cambio), {
        aviso: avisoNota(app, dia),
      });
    };

    const pinBtn = (ranura, etiqueta) => {
      const fijada = pines.includes(ranura === 'plato' ? 'almuerzo.plato' : `${comida}.${ranura}`);
      // Con texto («Fijar» / «Fijada»): el ícono solo no decía qué hace.
      return h('button', {
        type: 'button', class: `btn btn-pin ${fijada ? 'activo' : ''}`, 'aria-pressed': String(fijada),
        'aria-label': `${fijada ? 'Fijada' : 'Fijar'} ${etiqueta}`, title: fijada ? `${etiqueta}: fijada (las mejoras automáticas no la cambian)` : `Fijar ${etiqueta}: las mejoras automáticas no la cambian`, 'data-fk': `pin-${comida}-${ranura}`,
        onclick: () => app.commit((st) => S.alternarPin(st, dia, comida, ranura), `${DIA_NOMBRE[dia]} · ${fijada ? 'Quitar pin' : 'Fijar'}: ${etiqueta}`, {}),
      }, icon('pin'), h('span', { text: fijada ? 'Fijada' : 'Fijar' }));
    };

    const chip = (ranura, o, est, sug, seleccionada, { alClic, motivo = MOTIVO, costo = null } = {}) => {
      const motivoId = uid('motivo');
      const lleno = est === LLENO && !seleccionada;
      const estTexto = seleccionada ? 'elegida' : lleno ? 'quita otra para elegirla' : est === OK ? (pendiente ? 'lo resuelve' : 'permitida') : est === CAMBIO ? 'requiere cambio' : 'no combina';
      // Sin icono = combina; el ✓ queda solo en la opción elegida. Con la mezcla completa, las demás van sin icono (atenuadas).
      const ic = seleccionada ? 'check' : est === OK || lleno ? null : est === CAMBIO ? 'alert' : 'lock';
      if (ic) vistos.add(ic);
      const b = h('button', {
        type: 'button', class: `chip estado-${seleccionada ? 'elegida' : est} ${sug ? 'sugerida' : ''}`,
        'aria-pressed': String(seleccionada), 'data-roving': '', 'data-fk': `op-${comida}-${ranura}-${o.id}`,
        'aria-disabled': (est === BLOQ || est === LLENO) && !seleccionada ? 'true' : undefined,
        'aria-describedby': est === BLOQ && !seleccionada ? motivoId : undefined,
        onclick: alClic ?? (() => elegir(ranura, o.id, seleccionada ? null : est)),
      },
      ic ? icon(ic, 'chip-icono') : null,
      // «Requiere otro cambio» lo dicen el ícono (explicado en la leyenda) y el texto para lector de pantalla:
      // repetido en 7 de 10 opciones no dejaba leer la lista.
      h('span', { class: 'chip-nombre' }, o.nombre),
      sug ? h('span', { class: 'chip-sugerido', 'aria-hidden': 'true', text: 'Sugerido' }) : null,
      costo ? h('span', { class: `chip-costo ${costo.startsWith('+') ? 'mas' : costo.startsWith('≈') ? 'igual' : 'menos'}`, text: costo }) : null,
      sr(`, ${estTexto}${sug ? ', sugerida' : ''}`));
      const wrap = [b];
      if (est === BLOQ && !seleccionada) wrap.push(h('span', { id: motivoId, class: 'chip-motivo', text: motivo }));
      return wrap;
    };

    // ── Selector de plato (almuerzo) ──────────────────────────────────
    if (comida === 'almuerzo') {
      const est = estados.plato;
      const selId = uid('plato-sel');
      cuerpo.append(h('div', { class: 'plato-actual' },
        h('div', { class: 'plato-actual-info' }, h('span', { class: 'plato-label', text: 'Plato' }), h('strong', { text: nombreAlmuerzo(day) })),
        pinBtn('plato', 'Plato'),
        h('button', {
          type: 'button', class: 'btn', 'aria-expanded': String(ed.platoAbierto), 'aria-controls': selId, 'data-fk': 'cambiar-plato',
          'data-autofocus': ed.platoAbierto ? undefined : undefined,
          onclick: () => { ed.platoAbierto = !ed.platoAbierto; if (!ed.platoAbierto) ed.platoOrden = null; refrescar(); },
        }, ed.platoAbierto ? 'Cerrar platos' : 'Cambiar plato')));
      if (ed.platoAbierto) {
        const sugs = sugeridos(day, dia, hogar, 'almuerzo', 'plato', est, app.dias());
        if (!ed.platoOrden) ed.platoOrden = ordenarIds(PLATOS, est, sugs);
        // Cuánto cambia el costo del día para el hogar con cada plato: «−$10.000» o «+$36.600».
        const base = costoDia(day, dia, hogar);
        // El plato guardado solo cuenta como elegido si el almuerzo sigue siendo ese plato: si se le cambió la
        // proteína o la legumbre, ninguno va marcado (y el de partida muestra su precio como los demás).
        const elegido = nombreAlmuerzo(aplicarCambio(day, { comida: 'almuerzo', ranura: 'plato', opcion: day.almuerzo.plato })) === nombreAlmuerzo(day) ? day.almuerzo.plato : null;
        const delta = Object.fromEntries(ed.platoOrden.map((id) => [id, id === elegido ? 0
          : Math.round((costoDia(aplicarCambio(day, { comida: 'almuerzo', ranura: 'plato', opcion: id }), dia, hogar) - base) / 100) * 100]));
        // «≈ igual» si cambia menos de $1.000: sin nada parecía que faltaba el dato.
        const costoDe = (id) => (id === elegido ? null : Math.abs(delta[id]) < 1000 ? '≈ igual' : `${delta[id] > 0 ? '+' : '−'}${pesos(Math.abs(delta[id]))}`);
        // El de partida, si ya no es el de ahora, tiene su propio estado (volver a él arma el plato de nuevo).
        const estPlato = (id) => (id === day.almuerzo.plato && id !== elegido
          ? (diaValido(aplicarCambio(day, { comida: 'almuerzo', ranura: 'plato', opcion: id }), dia, hogar) ? OK : CAMBIO) : est[id]);
        const chipPlato = (id) => chip('plato', PLATO[id], estPlato(id), sugs.includes(id), id === elegido, { costo: costoDe(id) })
          .map((x) => { x.classList?.add('chip-plato'); return x; });
        // Orden: el de las sugerencias o, para cuidar el presupuesto, primero los que bajan el costo.
        const orden = ed.platoPorPrecio ? [...ed.platoOrden].sort((a, b) => delta[a] - delta[b]) : ed.platoOrden;
        // Primero los que combinan (y el de partida); los que requieren otro cambio, plegados aparte.
        const combinan = orden.filter((id) => id === elegido || estPlato(id) === OK);
        const otros = orden.filter((id) => !combinan.includes(id));
        const g = h('div', { id: selId, class: 'selector-platos', role: 'group', 'aria-label': 'Platos que combinan' });
        for (const id of combinan) g.append(...chipPlato(id));
        rovingGroup(g); setRovingTabindex(g);
        const ordenar = h('div', { class: 'segmentado orden-platos', role: 'group', 'aria-label': 'Ordenar los platos' },
          [[false, 'Sugeridos'], [true, 'Más baratos']].map(([v, t]) => h('button', {
            type: 'button', class: 'segmento', 'aria-pressed': String(!!ed.platoPorPrecio === v), 'data-fk': `orden-platos-${v ? 'precio' : 'sugeridos'}`,
            onclick: () => { ed.platoPorPrecio = v; refrescar(); },
          }, t)));
        cuerpo.append(ordenar, h('p', { class: 'ranura-ayuda', text: 'Junto a cada plato: cuánto sube o baja lo que cuesta el día para el hogar.' }), g);
        if (otros.length) {
          const g2 = h('div', { class: 'selector-platos', role: 'group', 'aria-label': 'Platos que requieren otro cambio' });
          for (const id of otros) g2.append(...chipPlato(id));
          rovingGroup(g2); setRovingTabindex(g2);
          cuerpo.append(h('details', { class: 'platos-otros', 'data-fk': 'platos-otros', open: ed.platosOtros || undefined, ontoggle: (e) => { ed.platosOtros = e.currentTarget.open; } },
            h('summary', { text: `${otros.length} ${otros.length === 1 ? 'plato más que requiere' : 'platos más que requieren'} otro cambio` }), g2));
        }
      }
    }

    // ── Tipo de cena: tazón o salada caliente ────────────────────────────
    if (comida === 'cena') {
      // El otro tipo nunca queda bloqueado: al elegirlo se ajustan sus opciones (ajustarCena); si aun así
      // no cumple, se marca como que requiere otro cambio y la zona «Para que funcione» lo propone.
      const est = Object.fromEntries(TIPOS_CENA.map((t) => [t.id, t.id === tipoCena(day) ? null
        : diaValido(ajustarCena(aplicarCambio(day, { comida: 'cena', ranura: 'tipo', opcion: t.id }), dia, hogar), dia, hogar) ? OK : CAMBIO]));
      const tituloId = uid('tipo');
      const g = h('div', { class: 'chips', role: 'group', 'aria-labelledby': tituloId });
      for (const t of TIPOS_CENA) g.append(...chip('tipo', t, est[t.id], false, t.id === tipoCena(day)));
      rovingGroup(g); setRovingTabindex(g);
      cuerpo.append(h('section', { class: 'ranura ranura-tipo' },
        h('div', { class: 'ranura-cab' }, h('h3', { id: tituloId, class: 'ranura-titulo', text: 'Tipo de cena' }), pinBtn('tipo', 'Tipo de cena')),
        h('p', { class: 'ranura-ayuda', text: 'Al cambiar el tipo, la cena se arma de nuevo con las opciones que mejor cumplen.' }),
        // Por qué la salada «requiere otro cambio» (lo normal cuando el hogar usa los polvos del tazón).
        est.salada === CAMBIO ? h('p', { class: 'ranura-ayuda', 'data-fk': 'tipo-por-que', text: 'La cena salada no lleva los polvos fortificados del tazón y sola no alcanza la proteína de hoy. Si la eliges, «Para que funcione» te dice qué ajustar.' }) : null,
        g));
    }

    // ── Ranuras ───────────────────────────────────────────────────────
    for (const r of ranurasDe(comida, day)) {
      if (r.editable === false) {
        const o = r.opciones[0];
        cuerpo.append(h('p', { class: 'ranura-fija', text: `${r.etiqueta}: ${o.nombre} (fijo)` }));
        continue;
      }
      const k = clave(r.id);
      const sel = seleccionDe(comida, day)[r.id];
      const elegidas = new Set(r.mezcla ? idsDe(sel) : [sel]);
      // Con mezcla: con el máximo elegido, las demás quedan atenuadas (una sola línea lo explica); un
      // aromático que no puede entrar se muestra bloqueado con su motivo; la única elegida no se quita.
      const lleno = r.mezcla && elegidas.size >= r.mezcla.max;
      const est = r.mezcla
        ? Object.fromEntries(Object.entries(estados[r.id]).map(([id, e]) => [id, e === null && !elegidas.has(id) ? (lleno ? LLENO : BLOQ) : e]))
        : estados[r.id];
      const motivoDe = (id) => (!r.mezcla || estados[r.id][id] !== null ? MOTIVO : 'Acompaña a otra verdura (un aromático por mezcla)');
      const opcionesChip = (id) => {
        if (!r.mezcla) return { motivo: motivoDe(id) };
        return {
          motivo: motivoDe(id),
          alClic: () => {
            const t = tocarOpcion(r, sel, id);
            if (t) elegir(r.id, t, est[id]);
          },
        };
      };
      const sugs = sugeridos(day, dia, hogar, comida, r.id, est, app.dias());
      // Lo que el hogar no come (Ajustes) no se ofrece; si sigue elegido, se muestra para poder cambiarlo.
      const ofrecidas = r.opciones.filter((o) => opcionPermitida(o) || elegidas.has(o.id));
      if (!ed.orden[k]) {
        ed.orden[k] = ordenarIds(ofrecidas, est, sugs);
        ed.plegadas[k] = new Set(ofrecidas.filter((o) => est[o.id] === BLOQ && !elegidas.has(o.id) && estados[r.id][o.id] !== null).map((o) => o.id));
      }
      // Excepciones: deja de ser 🔒 o es la seleccionada → sale del pliegue al final de las visibles.
      for (const id of [...ed.plegadas[k]]) {
        if (est[id] !== BLOQ || elegidas.has(id)) {
          ed.plegadas[k].delete(id);
          ed.orden[k] = [...ed.orden[k].filter((x) => x !== id), id];
          const visibles = ed.orden[k].filter((x) => !ed.plegadas[k].has(x) && x !== id);
          ed.orden[k] = [...visibles, id, ...ed.orden[k].filter((x) => ed.plegadas[k].has(x))];
        }
      }
      const tituloId = uid('ranura');
      const grupo = h('div', { class: 'chips', role: 'group', 'aria-labelledby': tituloId });
      for (const id of ed.orden[k]) {
        if (ed.plegadas[k].has(id)) continue;
        const o = r.opciones.find((x) => x.id === id);
        grupo.append(...chip(r.id, o, est[id], sugs.includes(id), elegidas.has(id), opcionesChip(id)));
      }
      const bloq = [...ed.plegadas[k]];
      const seccion = h('section', { class: 'ranura' },
        h('div', { class: 'ranura-cab' }, h('h3', { id: tituloId, class: 'ranura-titulo', text: r.etiqueta }), pinBtn(r.id, r.etiqueta)),
        r.mezcla ? h('p', { class: 'ranura-ayuda', text: lleno ? `Ya hay ${r.mezcla.max}: quita una para elegir otra.` : ayudaMezcla(r) }) : null,
        grupo);
      if (bloq.length) {
        const plegId = uid('bloq');
        seccion.append(h('button', {
          type: 'button', class: 'btn-enlace', 'aria-expanded': String(!!ed.verBloq[k]), 'aria-controls': plegId, 'data-fk': `verbloq-${k}`,
          onclick: () => { ed.verBloq[k] = !ed.verBloq[k]; refrescar(); },
        }, ed.verBloq[k] ? (bloq.length === 1 ? 'Ocultar la que no combina' : 'Ocultar las que no combinan') : `Ver ${bloq.length} ${bloq.length === 1 ? 'que no combina' : 'que no combinan'}`));
        if (ed.verBloq[k]) {
          const gb = h('div', { id: plegId, class: 'chips chips-bloqueadas', role: 'group', 'aria-label': `${r.etiqueta}: no combinan` });
          for (const id of bloq) gb.append(...chip(r.id, r.opciones.find((x) => x.id === id), BLOQ, false, false, opcionesChip(id)));
          rovingGroup(gb); setRovingTabindex(gb);
          seccion.append(gb);
        }
      }
      rovingGroup(grupo); setRovingTabindex(grupo);
      cuerpo.append(seccion);
    }
    // La leyenda solo hace falta si hay algo más que «elegida» (que ya dice el ✓ con su color).
    if (vistos.has('alert') || vistos.has('lock')) {
      leyenda.append(...[h('span', {}, icon('check'), ' elegida'),
        vistos.has('alert') ? h('span', {}, icon('alert'), ' requiere otro cambio') : null,
        vistos.has('lock') ? h('span', {}, icon('lock'), ' no combina') : null].filter(Boolean));
    } else leyenda.remove();

    // ── Zona «Para que funcione» (fija encima del pie) ──────────────────
    hoja.pie.querySelector('.zona-soluciones')?.remove();
    if (pendiente) {
      let sols;
      if (ed.ambar) {
        const sel = valorDe(day, ed.ambar.comida, ed.ambar.ranura);
        // Soluciones de esa opción (excluyen su ranura): se evalúan sobre el día actual.
        const prev = { ...day };
        sols = estadoOpcion(prev, dia, hogar, ed.ambar.comida, ed.ambar.ranura, sel, { conSoluciones: true }).soluciones;
      } else sols = solucionesDia(day, dia, hogar);
      const zona = h('div', { class: 'zona-soluciones' });
      const zid = uid('zona');
      zona.append(h('button', {
        type: 'button', class: 'zona-cab', 'aria-expanded': String(!ed.solPlegadas), 'aria-controls': zid, 'data-fk': 'zona-toggle',
        onclick: () => { ed.solPlegadas = !ed.solPlegadas; refrescar(); },
      }, h('strong', { text: 'Para que funcione' }), h('span', { text: ed.solPlegadas ? `(${Math.min(3, sols.length)})` : '' })));
      const cont = h('div', { id: zid, class: 'zona-lista', hidden: ed.solPlegadas });
      // Por qué: la nota puede seguir en A y aun así faltar algo (una regla del día no se cumple).
      const motivo = motivoDia(day, dia, hogar, hogar.map((p, i) => p.nombre || `Persona ${i + 1}`));
      if (motivo) cont.append(h('p', { class: 'zona-motivo', 'data-fk': 'zona-motivo', text: motivo }));
      if (!sols.length) cont.append(h('p', { text: 'No hay un cambio simple que lo resuelva' }));
      else cont.append(listaSoluciones(app, dia, sols, 3, (c) => {
        ed.ambar = null;
        app.commit((st) => S.elegir(st, dia, c), etiquetaCambio(app, dia, c), { aviso: avisoNota(app, dia) });
      }));
      zona.append(cont);
      hoja.pie.prepend(zona);
    } else ed.ambar = null;
  };

  const refrescar = () => { app.render(); };
  abrirHoja(build, { titulo: `${DIA_NOMBRE[dia]}: ${COMIDA_NOMBRE[comida].toLowerCase()}`, opener, clase: 'hoja-editor', conDeshacer: true });
  if (platoAbierto) {
    requestAnimationFrame(() => {
      const h0 = hojaAbierta();
      const first = h0?.panel.querySelector('.selector-platos [tabindex="0"]');
      first?.focus();
    });
  }
}

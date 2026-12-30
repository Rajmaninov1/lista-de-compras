// Vista Ajustes (§10): personas, kcal, género, suplementos, restablecer.

import { EXCLUSIONES, EXCLUSION_NOMBRE } from '../data/exclusiones.js';
import { h, icon, sr, btn, uid } from './dom.js';
import { DIAS, DIA_NOMBRE, DIA_CORTO, COMIDAS, COMIDA_NOMBRE, MODO_NOMBRE } from '../core/menu.js';
import { MAX_PERSONAS, parsearKcal, acotar, PESO_MIN, PESO_MAX, ESTATURA_MIN, ESTATURA_MAX, PROT_POR_KG, enCasa, comidasFuera, nuevoId } from '../core/household.js';
import { kcalSugeridas, admiteObjetivo, ACTIVIDADES, ACTIVIDAD_NOMBRE, OBJETIVOS, OBJETIVO_NOMBRE } from '../core/calorias.js';
import { KCAL_MIN, KCAL_MAX } from '../core/portions.js';
import { diaValido } from '../core/compat.js';
import { num } from '../core/shopping.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja, refrescarHoja } from './sheet.js';
import { TEXTO_INFO } from './score-view.js';
import { PRECIOS_INFO } from '../data/precios-info.js';
import { REPARTOS, REPARTO_DEFECTO } from '../core/portions.js';
import { ESTADOS, ANIOS_MIN, ANIOS_MAX, perfilDe, protConPeso, META_PROT } from '../data/targets.js';
import { seccionExportarImportar } from './config-share-view.js';

const mensajes = new Map(); // id persona → mensaje en línea de kcal
const stepper = new Map(); // id persona → { timer, base, entryId }

const EDAD_NOMBRE = { '4-8': '4 a 8 años', '9-13': '9 a 13 años', '14-18': '14 a 18 años', '19-50': '19 a 50 años', '51-70': '51 a 70 años', '71+': '71 años o más' };
const ESTADO_NOMBRE = { embarazo1: 'Embarazo, 1.er trimestre', embarazo2: 'Embarazo, 2.º trimestre', embarazo3: 'Embarazo, 3.er trimestre', lactancia: 'Lactancia' };
const calculadoraAbierta = new Set(); // ids de persona con la calculadora desplegada
const fueraAbierta = new Set(); // ids de persona con «Comidas fuera de casa» desplegado
const decimal = (x) => String(x).replace('.', ',');
// Número de un campo de texto («72,5» o «72.5»); '' → null; inválido → undefined.
function leerNumero(texto) {
  const t = texto.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

const nombreDe = (p, i) => p.nombre || `Persona ${i + 1}`;

// Aviso del hogar: añade «N días por revisar» si quedan pendientes.
function avisoHogar(texto) {
  return (prev, next) => {
    const pend = DIAS.filter((d) => !diaValido(next.semana.dias[d], d, next.config.personas));
    return pend.length ? `${texto}. ${pend.length} ${pend.length === 1 ? 'día' : 'días'} por revisar` : texto;
  };
}

// Tarjeta de persona. modo: 'app' (cambios al instante, con pila) | 'borrador' (bienvenida).
export function tarjetaPersona(ctx, p, i, total) {
  const kid = uid('kcal');
  const msgId = uid('kcal-msg');
  const actualizar = (campos, etiqueta, aviso) => ctx.actualizar(p.id, campos, etiqueta, aviso);
  const kcalInput = h('input', {
    id: kid, type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'kcal-input', 'data-fk': `kcal-${p.id}`,
    'aria-describedby': mensajes.has(p.id) ? msgId : undefined,
  });
  kcalInput.value = num(p.kcal);
  kcalInput.addEventListener('change', () => {
    const v = parsearKcal(kcalInput.value);
    if (v === null) {
      mensajes.set(p.id, 'Escribe un número; se mantiene el valor anterior.');
      kcalInput.value = num(p.kcal);
      ctx.refrescar();
      return;
    }
    const a = acotar(v);
    if (a !== v) mensajes.set(p.id, `Ajustado al rango permitido (${num(KCAL_MIN)}–${num(KCAL_MAX)}).`);
    else mensajes.delete(p.id);
    if (a !== p.kcal) actualizar({ kcal: a }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(a)}`);
    else { kcalInput.value = num(a); ctx.refrescar(); }
  });
  const paso = (delta) => {
    const nuevo = acotar(p.kcal + delta);
    if (nuevo === p.kcal) return;
    ctx.paso(p, nuevo, i);
  };
  const genero = (g) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(p.genero === g), 'data-fk': `gen-${p.id}-${g}`,
    onclick: () => { if (p.genero !== g) actualizar({ genero: g }, `${nombreDe(p, i)} · género`, `${nombreDe(p, i)}: ${g === 'H' ? 'Hombre' : 'Mujer'}`); },
  }, g === 'H' ? 'Hombre' : 'Mujer');
  // Campo numérico del perfil (edad, peso, estatura): fuera de rango o inválido, avisa y no cambia.
  const campoNumero = (clave, etiqueta, unidad, min, max, { entero = false } = {}) => {
    const id = uid(clave);
    const msg = mensajes.get(`${p.id}:${clave}`);
    const input = h('input', {
      id, type: 'text', inputmode: entero ? 'numeric' : 'decimal', autocomplete: 'off', class: 'num-input', 'data-fk': `${clave}-${p.id}`,
      placeholder: clave === 'anios' && p.anios === null ? EDAD_NOMBRE[p.edad].replace(' años', '') : '',
    });
    input.value = p[clave] === null ? '' : decimal(p[clave]);
    input.addEventListener('change', () => {
      const v = leerNumero(input.value);
      if (v === undefined || (v !== null && (v < min || v > max))) {
        mensajes.set(`${p.id}:${clave}`, `Escribe un número entre ${num(min)} y ${num(max)}.`);
        ctx.refrescar();
        return;
      }
      mensajes.delete(`${p.id}:${clave}`);
      const val = v === null ? null : entero ? Math.round(v) : Math.round(v * 10) / 10;
      if (val !== p[clave]) actualizar({ [clave]: val }, `${nombreDe(p, i)} · ${etiqueta.toLowerCase()}`, null);
    });
    return h('div', { class: 'campo-num' },
      h('label', { for: id, text: etiqueta }),
      h('span', { class: 'campo-num-control' }, input, h('span', { class: 'campo-unidad', text: unidad })),
      msg ? h('p', { class: 'mensaje-linea', text: msg }) : null);
  };
  const pf = perfilDe(p);
  const puedeEstado = p.genero === 'M' && ['14-18', '19-50'].includes(pf.edad);
  const estadoSel = h('select', {
    class: 'select', 'data-fk': `estado-${p.id}`, 'aria-label': 'Embarazo o lactancia',
    onchange: (e) => actualizar({ estado: e.target.value || null }, `${nombreDe(p, i)} · embarazo o lactancia`, e.target.value ? ESTADO_NOMBRE[e.target.value] : 'Sin embarazo ni lactancia'),
  }, h('option', { value: '', text: 'Sin embarazo ni lactancia' }), ESTADOS.map((x) => h('option', { value: x, text: ESTADO_NOMBRE[x], selected: p.estado === x })));
  const seccionEstado = puedeEstado ? h('div', { class: 'campo-estado' }, estadoSel,
    p.estado ? h('p', { class: 'nota-campo', text: `Suma ${num({ embarazo1: 0, embarazo2: 340, embarazo3: 452, lactancia: 330 }[p.estado])} kcal en la calculadora y cuenta el ácido fólico del suplemento prenatal (400 µg). El hierro que haga falta como suplemento lo indica el médico.` }) : null) : null;

  // Calculadora (plegable): peso, estatura, actividad y objetivo sugieren las kcal; meta de proteína por peso.
  const sug = kcalSugeridas(p);
  const sugA = sug ? acotar(sug.kcal) : null;
  const actividadSel = h('select', {
    class: 'select', 'data-fk': `actividad-${p.id}`, 'aria-label': 'Actividad física',
    onchange: (e) => actualizar({ actividad: e.target.value }, `${nombreDe(p, i)} · actividad`, null),
  }, ACTIVIDADES.map((x) => h('option', { value: x, text: ACTIVIDAD_NOMBRE[x], selected: p.actividad === x })));
  const objetivoBtn = (o) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(p.objetivo === o), 'data-fk': `objetivo-${p.id}-${o}`,
    onclick: () => { if (p.objetivo !== o) actualizar({ objetivo: o }, `${nombreDe(p, i)} · objetivo`, null); },
  }, OBJETIVO_NOMBRE[o]);
  const protSel = h('select', {
    class: 'select', 'data-fk': `prot-${p.id}`, 'aria-label': 'Meta de proteína',
    onchange: (e) => actualizar({ protPorKg: e.target.value ? Number(e.target.value) : null }, `${nombreDe(p, i)} · proteína`, null),
  }, h('option', { value: '', text: 'Según las calorías' }), PROT_POR_KG.map((x) => h('option', { value: String(x), text: `${decimal(x)} g por kg de peso (entrena)`, selected: p.protPorKg === x })));
  const protDia = p.protPorKg && p.peso ? Math.round(protConPeso(META_PROT[p.genero](acotar(p.kcal)), acotar(p.kcal), pf)) : null;
  const calc = h('details', {
    class: 'calculadora', open: calculadoraAbierta.has(p.id),
    ontoggle: (e) => { if (e.target.open) calculadoraAbierta.add(p.id); else calculadoraAbierta.delete(p.id); },
  },
  // El estado se guarda ya en el clic (antes del evento toggle), por si la vista se vuelve a dibujar entre medias.
  h('summary', {
    'data-fk': `calc-${p.id}`, text: 'Calcular calorías y proteína',
    onclick: (e) => { if (e.currentTarget.parentElement.open) calculadoraAbierta.delete(p.id); else calculadoraAbierta.add(p.id); },
  }),
  h('div', { class: 'calc-campos' },
    campoNumero('peso', 'Peso', 'kg', PESO_MIN, PESO_MAX),
    campoNumero('estatura', 'Estatura', 'cm', ESTATURA_MIN, ESTATURA_MAX, { entero: true })),
  h('label', { class: 'campo-select' }, h('span', { text: 'Actividad física' }), actividadSel),
  admiteObjetivo(p) ? h('div', { class: 'campo-select' }, h('span', { text: 'Objetivo de peso' }),
    h('div', { class: 'segmentado segmentado-3', role: 'group', 'aria-label': 'Objetivo de peso' }, OBJETIVOS.map(objetivoBtn))) : null,
  sug
    ? h('div', { class: 'calc-resultado' },
      h('p', {}, 'Sugeridas: ', h('strong', { text: `${num(sugA)} kcal` }),
        sugA !== sug.kcal ? h('span', { class: 'nota-campo', text: ` (el cálculo da ${num(sug.kcal)}; la app trabaja entre ${num(KCAL_MIN)} y ${num(KCAL_MAX)})` }) : null),
      btn(sugA === p.kcal ? 'En uso' : `Usar ${num(sugA)} kcal`, {
        attrs: { disabled: sugA === p.kcal, 'data-fk': `usar-kcal-${p.id}` },
        onClick: () => { mensajes.delete(p.id); actualizar({ kcal: sugA }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(sugA)}`); },
      }))
    : h('p', { class: 'nota-campo', text: 'Para calcular, escribe la edad, el peso y la estatura.' }),
  h('label', { class: 'campo-select' }, h('span', { text: 'Meta de proteína' }), protSel),
  p.protPorKg ? h('p', { class: 'nota-campo', text: protDia ? `≈ ${num(protDia)} g de proteína al día (hasta un 33 % de las calorías).` : 'Escribe el peso para usar esta meta.' }) : null);
  const nombreInput = h('input', { type: 'text', class: 'nombre-input', placeholder: `Persona ${i + 1}`, maxlength: '40', 'data-fk': `nombre-${p.id}`, 'aria-label': `Nombre de la persona ${i + 1}` });
  nombreInput.value = p.nombre;
  nombreInput.addEventListener('change', () => {
    const v = nombreInput.value.trim().slice(0, 40);
    if (v !== p.nombre) actualizar({ nombre: v }, `Nombre de ${nombreDe(p, i)}`, null);
  });
  return h('li', { class: 'persona' },
    h('div', { class: 'persona-cab' }, nombreInput,
      ctx.duplicar ? btn(`Duplicar a ${nombreDe(p, i)}`, { icon: 'copy', soloIcono: true, cls: 'btn-icono', onClick: () => ctx.duplicar(p, i), attrs: { disabled: total >= MAX_PERSONAS, 'data-fk': `duplicar-${p.id}` } }) : null,
      ctx.quitar ? btn(`Quitar a ${nombreDe(p, i)}`, { icon: 'close', soloIcono: true, cls: 'btn-icono', onClick: () => ctx.quitar(p, i), attrs: { disabled: total <= 1, 'data-fk': `quitar-${p.id}` } }) : null),
    p.revisar ? h('p', { class: 'revisar', role: 'note' }, icon('alert'), ' Revisa estos datos') : null,
    h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Género' }, genero('H'), genero('M')),
    h('div', { class: 'fila-edad' }, campoNumero('anios', 'Edad', 'años', ANIOS_MIN, ANIOS_MAX, { entero: true }),
      p.anios === null ? h('p', { class: 'nota-campo', text: `Sin la edad se usan las metas de ${EDAD_NOMBRE[p.edad]}.` }) : null),
    seccionEstado,
    h('div', { class: 'kcal-fila' },
      h('label', { for: kid, class: 'kcal-label', text: 'Calorías diarias' }),
      h('div', { class: 'kcal-control' },
        btn('Restar 50 kcal', { icon: 'minus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(-50), attrs: { 'data-fk': `menos-${p.id}` } }),
        kcalInput,
        btn('Sumar 50 kcal', { icon: 'plus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(50), attrs: { 'data-fk': `mas-${p.id}` } })),
      mensajes.has(p.id) ? h('p', { id: msgId, class: 'mensaje-linea', text: mensajes.get(p.id) }) : null,
      h('div', { class: 'atajos', role: 'group', 'aria-label': 'Atajos de calorías' }, [1500, 1900, 2400].map((k) => h('button', {
        type: 'button', class: 'chip chip-mini', 'aria-pressed': String(p.kcal === k), 'data-fk': `atajo-${p.id}-${k}`,
        onclick: () => { mensajes.delete(p.id); if (p.kcal !== k) actualizar({ kcal: k }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(k)}`); },
      }, num(k))))),
    calc,
    seccionFuera(p, i, actualizar),
    h('label', { class: 'interruptor' },
      h('input', {
        type: 'checkbox', role: 'switch', checked: p.suplementos, 'data-fk': `sup-${p.id}`,
        onchange: (e) => actualizar({ suplementos: e.target.checked }, `${nombreDe(p, i)} · suplementos`, `Suplementos de ${nombreDe(p, i)}: ${e.target.checked ? 'sí' : 'no'}`),
      }),
      h('span', { text: 'Suplementos (vitamina C y creatina)' })));
}

// Comidas fuera de casa: por comida, los días en que la persona no la come en casa (no se sirve ni se compra).
function seccionFuera(p, i, actualizar) {
  const n = comidasFuera(p);
  const alternar = (c, d) => {
    const fuera = { ...p.fuera, [c]: enCasa(p, d, c) ? [...p.fuera[c], d] : p.fuera[c].filter((x) => x !== d) };
    const en = enCasa(p, d, c);
    actualizar({ fuera }, `${nombreDe(p, i)} · comidas fuera`, `${nombreDe(p, i)}: ${COMIDA_NOMBRE[c].toLowerCase()} del ${DIA_NOMBRE[d].toLowerCase()} ${en ? 'fuera de casa' : 'en casa'}`);
  };
  return h('details', {
    class: 'calculadora fuera', open: fueraAbierta.has(p.id),
    ontoggle: (e) => { if (e.target.open) fueraAbierta.add(p.id); else fueraAbierta.delete(p.id); },
  },
  h('summary', {
    'data-fk': `fuera-${p.id}`,
    onclick: (e) => { if (e.currentTarget.parentElement.open) fueraAbierta.delete(p.id); else fueraAbierta.add(p.id); },
  }, 'Comidas fuera de casa', n ? h('span', { class: 'summary-cuenta', text: `· ${n} por semana` }) : null),
  h('p', { class: 'nota-campo', text: 'Marca lo que no come en casa: esa porción no se sirve ni se compra. La nota del día la cuenta como si fuera la del menú.' }),
  h('table', { class: 'tabla-fuera' },
    h('thead', {}, h('tr', {}, h('td'), DIAS.map((d) => h('th', { scope: 'col', title: DIA_NOMBRE[d], text: DIA_CORTO[d] })))),
    h('tbody', {}, COMIDAS.map((c) => h('tr', {}, h('th', { scope: 'row' }, h('abbr', { title: COMIDA_NOMBRE[c], text: { desayuno: 'Desay.', almuerzo: 'Alm.', cena: 'Cena' }[c] })), DIAS.map((d) => {
      const fuera = !enCasa(p, d, c);
      return h('td', {}, h('button', {
        type: 'button', class: `dia-fuera ${fuera ? 'activo' : ''}`, 'aria-pressed': String(fuera), 'data-fk': `fuera-${p.id}-${c}-${d}`,
        'aria-label': `${COMIDA_NOMBRE[c]} del ${DIA_NOMBRE[d].toLowerCase()} fuera de casa`, onclick: () => alternar(c, d),
      }, fuera ? icon('close') : null));
    }))))));
}

// ── Personas: lista resumida + detalle (como la vista Menú). En escritorio, la lista a la izquierda y la
// tarjeta de la elegida a la derecha; en móvil, la tarjeta se abre en una hoja con «‹ 3 de 8 ›».
let personaElegida = null;
const ESCRITORIO = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px)') : { matches: false, addEventListener() {} };
let hojaPersonaAbierta = false;

const ESTADO_CORTO = { embarazo1: 'Embarazo (1.er trim.)', embarazo2: 'Embarazo (2.º trim.)', embarazo3: 'Embarazo (3.er trim.)', lactancia: 'Lactancia' };
const resumenPersona = (p) => [p.genero === 'M' ? 'Mujer' : 'Hombre', p.anios !== null ? `${p.anios} años` : null, `${num(p.kcal)} kcal`].filter(Boolean).join(' · ');
function extrasPersona(p) {
  const fuera = COMIDAS.filter((c) => p.fuera?.[c]?.length).map((c) => `${COMIDA_NOMBRE[c].toLowerCase()} fuera ${p.fuera[c].length} ${p.fuera[c].length === 1 ? 'día' : 'días'}`);
  const t = [p.estado ? ESTADO_CORTO[p.estado] : null, p.protPorKg ? 'entrena' : null, ...fuera].filter(Boolean).join(' · ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}
const inicial = (p, i) => (p.nombre.trim() ? p.nombre.trim().charAt(0).toUpperCase() : String(i + 1));

function listaPersonas(personas, iSel, { elegir, anadir, escritorio }) {
  const total = personas.reduce((s, p) => s + p.kcal, 0);
  const lleno = personas.length >= MAX_PERSONAS;
  return h('div', { class: 'personas-maestro' },
    h('ul', { class: 'personas-lista', 'aria-labelledby': 'personas-titulo' },
      personas.map((p, i) => {
        const extras = extrasPersona(p);
        return h('li', {}, h('button', {
          type: 'button', class: 'persona-fila', 'data-fk': `persona-${p.id}`,
          'aria-current': escritorio && i === iSel ? 'true' : undefined, 'aria-haspopup': escritorio ? undefined : 'dialog',
          onclick: (e) => elegir(p.id, e.currentTarget),
        },
        h('span', { class: 'persona-avatar', 'aria-hidden': 'true', text: inicial(p, i) }),
        h('span', { class: 'persona-fila-texto' },
          h('span', { class: 'persona-fila-nombre' }, nombreDe(p, i), p.revisar ? h('span', { class: 'persona-revisar' }, icon('alert'), sr(' (revisar datos)')) : null),
          h('span', { class: 'persona-fila-meta', text: resumenPersona(p) }),
          extras ? h('span', { class: 'persona-fila-extra', text: extras }) : null),
        icon('right')));
      }),
      h('li', {}, h('button', {
        type: 'button', class: 'persona-fila persona-fila-nueva', 'data-fk': 'anadir', disabled: lleno, onclick: (e) => anadir(e.currentTarget),
      }, h('span', { class: 'persona-avatar', 'aria-hidden': 'true' }, icon('plus')),
      h('span', { class: 'persona-fila-texto' }, h('span', { class: 'persona-fila-nombre', text: 'Añadir persona' }),
        lleno ? h('span', { class: 'persona-fila-meta', text: `Máximo ${MAX_PERSONAS} personas` }) : null)))),
    h('p', { class: 'personas-total', text: `Hogar: ${personas.length} ${personas.length === 1 ? 'persona' : 'personas'} · ${num(total)} kcal al día` }));
}

let refrescarAjustes = () => {};

// Móvil: la tarjeta de la persona elegida en una hoja, con «‹ anterior · siguiente ›» en la cabecera.
function abrirHojaPersona(app, ctx, opener) {
  hojaPersonaAbierta = true;
  abrirHoja((cuerpo, hoja) => {
    const ps = app.hogar();
    let i = ps.findIndex((p) => p.id === personaElegida);
    if (i < 0) { i = 0; personaElegida = ps[0].id; }
    const ir = (d) => { personaElegida = ps[i + d].id; refrescarHoja(); hoja.titulo.focus(); };
    hoja.titulo.textContent = `${nombreDe(ps[i], i)} · ${i + 1} de ${ps.length}`;
    // Al cerrar, el foco vuelve a la fila de la persona que se estaba viendo.
    hoja.opener = null;
    hoja.openerFk = `persona-${personaElegida}`;
    hoja.acciones.append(
      btn('Persona anterior', { icon: 'left', soloIcono: true, cls: 'btn-icono', onClick: () => ir(-1), attrs: { disabled: i === 0, 'data-fk': 'persona-ant' } }),
      btn('Persona siguiente', { icon: 'right', soloIcono: true, cls: 'btn-icono', onClick: () => ir(1), attrs: { disabled: i === ps.length - 1, 'data-fk': 'persona-sig' } }));
    cuerpo.append(h('ul', { class: 'personas personas-una' }, tarjetaPersona(ctx, ps[i], i, ps.length)));
  }, { titulo: '', opener, clase: 'hoja-persona', onClose: () => { hojaPersonaAbierta = false; } });
}

// Al cruzar el ancho de escritorio, se vuelve a dibujar (lista + detalle o lista + hoja).
ESCRITORIO.addEventListener('change', () => {
  if (hojaPersonaAbierta) cerrarHoja({ foco: false });
  refrescarAjustes();
});

export function renderAjustes(app, root) {
  refrescarAjustes = () => app.render();
  const personas = app.hogar();
  const ctx = {
    refrescar: () => app.render(),
    actualizar: (id, campos, etiqueta, aviso) => app.commit((st) => S.actualizarPersona(st, id, campos), etiqueta, { aviso: aviso ? avisoHogar(aviso) : undefined }),
    paso: (p, nuevo, i) => {
      // Toques seguidos sin pausa de 1 s: una sola acción (una entrada en la pila).
      const s = stepper.get(p.id);
      mensajes.delete(p.id);
      let prevPila = app.state;
      if (s && app.historial.cima?.id === s.entryId) {
        clearTimeout(s.timer);
        app.historial.pila.pop();
        prevPila = s.prevPila;
      }
      const entryId = app.commit((st) => S.actualizarPersona(st, p.id, { kcal: nuevo }), `${nombreDe(p, i)} · kcal`, {
        aviso: avisoHogar(`Calorías de ${nombreDe(p, i)}: ${num(nuevo)}`), prevPila,
      });
      stepper.set(p.id, { entryId, prevPila, timer: setTimeout(() => stepper.delete(p.id), 1000) });
    },
    quitar: (p, i) => {
      // Al quitar, queda elegida la persona anterior (o la siguiente si era la primera); la hoja se cierra.
      const vecina = personas[i - 1] ?? personas[i + 1];
      if (vecina) personaElegida = vecina.id;
      if (hojaPersonaAbierta) cerrarHoja({ foco: false });
      app.commit((st) => S.quitarPersona(st, p.id), `Quitar ${nombreDe(p, i)}`, { aviso: avisoHogar(`${nombreDe(p, i)} quitada`) });
      if (!ESCRITORIO.matches) document.querySelector(`[data-fk="persona-${CSS.escape(personaElegida)}"]`)?.focus();
    },
    duplicar: (p, i) => {
      const nuevo = nuevoId();
      app.commit((st) => S.duplicarPersona(st, p.id, nuevo), `Duplicar ${nombreDe(p, i)}`, { aviso: avisoHogar(`${nombreDe(p, i)} duplicada: cambia lo que sea distinto`) });
      personaElegida = nuevo;
      refrescarAjustes();
    },
  };
  if (!personas.some((p) => p.id === personaElegida)) personaElegida = personas[0].id;
  const iSel = personas.findIndex((p) => p.id === personaElegida);
  const escritorio = ESCRITORIO.matches;
  const abrir = (opener) => abrirHojaPersona(app, ctx, opener);
  const elegir = (id, opener) => {
    personaElegida = id;
    if (escritorio) refrescarAjustes(); else abrir(opener);
  };
  const anadir = (opener) => {
    app.commit((st) => S.anadirPersona(st), 'Añadir persona', { aviso: avisoHogar('Persona añadida') });
    const ps = app.hogar();
    personaElegida = ps[ps.length - 1].id;
    if (escritorio) refrescarAjustes(); else abrir(opener);
  };
  root.append(h('h1', { tabindex: '-1', text: 'Ajustes' }));
  root.append(seccionExportarImportar(app));
  root.append(h('h2', { class: 'ajustes-sub', id: 'personas-titulo', text: 'Personas del hogar' }));
  const lista = listaPersonas(personas, iSel, { elegir, anadir, escritorio });
  root.append(escritorio
    ? h('div', { class: 'personas-md' }, lista, h('div', { class: 'personas-detalle' },
      h('ul', { class: 'personas personas-una', 'aria-label': `Datos de ${nombreDe(personas[iSel], iSel)}` }, tarjetaPersona(ctx, personas[iSel], iSel, personas.length))))
    : lista);
  const pend = app.pendientes();
  if (pend.length) {
    root.append(h('p', { class: 'aviso-pendientes', role: 'note' }, icon('alert'),
      h('span', { text: `${pend.length} ${pend.length === 1 ? 'día' : 'días'} por revisar` }),
      h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: pend[0] }) }, `Ir al ${DIA_NOMBRE[pend[0]].toLowerCase()}`)));
  }
  root.append(seccionExclusiones(app));
  root.append(seccionMenuInicial(app));
  root.append(seccionReparto(app));
  root.append(h('p', { class: 'texto-info', text: TEXTO_INFO }));
  root.append(h('div', { class: 'ajustes-restablecer' },
    btn('Restablecer semana', { onClick: () => app.commit((st) => S.restablecerSemana(st), 'Restablecer semana', { aviso: 'Semana restablecida' }), attrs: { 'data-fk': 'rest-semana' } }),
    btn('Restablecer todo', { cls: 'btn-peligro', onClick: (e) => confirmarTodo(app, e.currentTarget), attrs: { 'data-fk': 'rest-todo' } })));
}

// ── Menú inicial (§14.3) ────────────────────────────────────────────────

export function aplicarMenuASemana(app) {
  const { saltados } = S.planMenuInicial(app.state);
  const extra = saltados ? `. ${saltados} ${saltados === 1 ? 'día se dejó como estaba' : 'días se dejaron como estaban'} para no descuadrarlos` : '';
  app.commit((st) => S.aplicarMenuInicial(st), 'Aplicar menú inicial a esta semana', { aviso: `Menú inicial aplicado a esta semana${extra}` });
}

const AYUDA_MODO = {
  variado: 'Variado: la semana con mejor nota y más variedad (ninguna comida ni proteína repetida); el costo solo desempata.',
  economico: 'Económico: la semana más barata con variedad (ninguna comida igual y menos frutas y verduras repetidas).',
  muy_economico: 'Muy económico: la semana más barata que cumple todas las reglas de salud. El precio manda sobre la variedad.',
};

// ── Alimentos que el hogar no come ─────────────────────────────────────
const AYUDA_EXCLUSION = {
  pescado: 'Sin pescado falta omega-3 EPA y DHA: la nota de la semana lo muestra. Un suplemento de omega-3 de algas lo cubre; pregúntale a tu médico.',
  lacteos: 'La cena se prepara con agua y proteína vegetal; la bebida de almendras aporta el calcio.',
  huevo: 'El desayuno usa queso o fríjoles (calentado).',
  vegetariano: 'Sin carne ni pescado; con huevo y lácteos. El almuerzo puede llevar legumbre como proteína.',
};
function seccionExclusiones(app) {
  const actual = app.state.config.exclusiones ?? [];
  const alternar = (e) => {
    const sigue = actual.includes(e) ? actual.filter((x) => x !== e) : [...actual, e];
    const activa = !actual.includes(e);
    app.commit((st) => S.setExclusiones(st, sigue), `${EXCLUSION_NOMBRE[e]}`, {
      aviso: activa ? `${EXCLUSION_NOMBRE[e]}: se cambiaron las comidas de la semana que lo llevaban` : `${EXCLUSION_NOMBRE[e]}: quitado`,
    });
  };
  return h('section', { class: 'exclusiones' },
    h('h2', { class: 'ajustes-sub', id: 'exclusiones-titulo', text: 'Alimentos que no se comen' }),
    h('div', { class: 'opciones-exclusion', role: 'group', 'aria-labelledby': 'exclusiones-titulo' }, EXCLUSIONES.map((e) => h('button', {
      type: 'button', class: 'segmento', 'aria-pressed': String(actual.includes(e)), 'data-fk': `excluir-${e}`, onclick: () => alternar(e),
    }, EXCLUSION_NOMBRE[e]))),
    h('p', { class: 'ayuda', text: actual.length
      ? actual.map((e) => AYUDA_EXCLUSION[e]).join(' ')
      : 'Para todo el hogar. Lo que se excluye no aparece en el menú ni en la lista, y los menús se ajustan para seguir cumpliendo las reglas.' }),
    actual.length ? h('p', { class: 'ayuda', text: 'Revisa las etiquetas del pan, la granola y los polvos: pueden llevar leche o huevo.' }) : null);
}

function seccionMenuInicial(app) {
  const actual = app.state.config.menuInicial;
  const opcion = (m) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(actual === m), 'data-fk': `modo-${m}`,
    onclick: () => {
      if (actual === m) return;
      app.commit((st) => S.setMenuInicial(st, m), `Menú inicial: ${MODO_NOMBRE[m]}`, {
        aviso: `Menú inicial: ${MODO_NOMBRE[m]}. Se aplicará en la próxima semana`,
        accion: (prev, next) => (S.puedeAplicarMenu(next) ? { texto: 'Aplicar a esta semana', fn: () => aplicarMenuASemana(app) } : null),
      });
    },
  }, MODO_NOMBRE[m]);
  return h('section', { class: 'menu-inicial' },
    h('h2', { class: 'ajustes-sub', id: 'menu-inicial-titulo', text: 'Menú inicial' }),
    h('div', { class: 'segmentado segmentado-3', role: 'group', 'aria-labelledby': 'menu-inicial-titulo' }, opcion('variado'), opcion('economico'), opcion('muy_economico')),
    h('p', { class: 'ayuda', text: AYUDA_MODO[actual] }),
    h('p', { class: 'ayuda' }, 'Se usa en las semanas nuevas, al restaurar un día y al restablecer la semana. Lo que fijes con ', icon('pin'), sr('el pin'), ' se conserva al empezar cada semana nueva; restaurar o restablecer lo quita.'),
    h('details', { class: 'ayuda plegable' }, h('summary', { text: 'Reglas de salud y precios' }), h('p', { text: `Los tres cumplen las mismas reglas de salud cada día (proteína, fibra, hierro, calcio, vitamina C y folato; grasa ≤ 35 %; nota ≥ 97) y en la semana (omega-3: pescado graso 2 días).`
      + (PRECIOS_INFO.fuente ? ` Precios estimados con datos de ${PRECIOS_INFO.fuente} (${PRECIOS_INFO.ciudad}, ${PRECIOS_INFO.semana}). Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co.` : '') })),
    S.puedeAplicarMenu(app.state)
      ? btn('Aplicar a esta semana', { onClick: () => aplicarMenuASemana(app), attrs: { 'data-fk': 'aplicar-menu' } })
      : null);
}

// ── Reparto de las kcal entre comidas ──────────────────────────────────
const REPARTO_NOMBRE = { equilibrado: 'Equilibrado', almuerzo_fuerte: 'Almuerzo fuerte', desayuno_fuerte: 'Desayuno fuerte' };
const pctTexto = (r) => `${Math.round(r.desayuno * 100)}/${Math.round(r.almuerzo * 100)}/${Math.round(r.cena * 100)}`;
const igual = (a, b) => ['desayuno', 'almuerzo', 'cena'].every((c) => Math.abs(a[c] - b[c]) < 0.005);

function seccionReparto(app) {
  const actual = app.state.config.reparto ?? REPARTO_DEFECTO;
  const aplicar = (r, nombre) => app.commit((st) => S.setReparto(st, r), `Reparto: ${nombre}`, { aviso: `Reparto de las comidas: ${pctTexto(r)} %` });
  const opcion = (id) => h('button', {
    type: 'button', class: 'segmento', 'aria-pressed': String(igual(actual, REPARTOS[id])), 'data-fk': `reparto-${id}`,
    onclick: () => { if (!igual(actual, REPARTOS[id])) aplicar(REPARTOS[id], REPARTO_NOMBRE[id]); },
  }, REPARTO_NOMBRE[id]);
  const entradas = {};
  const campo = (c, etiqueta) => {
    entradas[c] = h('input', { type: 'number', class: 'campo', min: '15', max: '60', step: '5', inputmode: 'numeric', value: String(Math.round(actual[c] * 100)), 'data-fk': `reparto-${c}`, 'aria-label': `${etiqueta} (%)` });
    return h('label', { class: 'reparto-campo' }, h('span', { text: etiqueta }), h('span', { class: 'reparto-valor' }, entradas[c], '%'));
  };
  const aviso = h('p', { class: 'ayuda reparto-error', 'aria-live': 'polite' });
  const guardar = () => {
    const r = Object.fromEntries(Object.entries(entradas).map(([c, el]) => [c, Number(el.value) / 100]));
    const total = Math.round((r.desayuno + r.almuerzo + r.cena) * 100);
    if (total !== 100) { aviso.textContent = `Las tres suman ${total} %: deben sumar 100 %.`; return; }
    if (Object.values(r).some((x) => !(x >= 0.15 && x <= 0.6))) { aviso.textContent = 'Cada comida debe tener entre 15 y 60 %.'; return; }
    aviso.textContent = '';
    if (!igual(actual, r)) aplicar(r, 'personalizado');
  };
  return h('section', { class: 'reparto' },
    h('h2', { class: 'ajustes-sub', id: 'reparto-titulo', text: 'Reparto de las comidas' }),
    h('div', { class: 'segmentado segmentado-3', role: 'group', 'aria-labelledby': 'reparto-titulo' }, ...Object.keys(REPARTOS).map(opcion)),
    h('div', { class: 'reparto-campos' }, campo('desayuno', 'Desayuno'), campo('almuerzo', 'Almuerzo'), campo('cena', 'Cena'),
      btn('Guardar reparto', { onClick: guardar, attrs: { 'data-fk': 'reparto-usar' } })),
    aviso,
    h('p', { class: 'ayuda', text: 'Qué parte de las kcal del día va en cada comida. Con esto se calculan las porciones de cada persona.' }));
}

function confirmarTodo(app, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(h('p', { text: 'Se borrarán el hogar, el menú, la lista y las preferencias. No se puede deshacer.' }),
      h('div', { class: 'lista-acciones' },
        btn('Cancelar', { onClick: () => cerrarHoja(), attrs: { 'data-autofocus': '' } }),
        btn('Borrar todo', { cls: 'btn-peligro', onClick: () => { cerrarHoja({ foco: false }); app.restablecerTodo(); } })));
  }, { titulo: '¿Restablecer todo?', opener });
}

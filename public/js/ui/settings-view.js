// Vista Ajustes (§10): personas, kcal, género, creatina, restablecer.

import { EXCLUSIONES, EXCLUSION_NOMBRE, exclusiones as exclusionesHogar } from '../data/exclusiones.js';
import { h, icon, sr, btn, uid } from './dom.js';
import { DIAS, DIA_NOMBRE, DIA_CORTO, COMIDAS, COMIDA_NOMBRE, MODO_NOMBRE } from '../core/menu.js';
import { MAX_PERSONAS, parsearKcal, acotar, PESO_MIN, PESO_MAX, ESTATURA_MIN, ESTATURA_MAX, PROT_POR_KG, enCasa, comidasFuera, nuevoId, esMenor } from '../core/household.js';
import { verDetalles } from './detalle.js';
import { kcalSugeridas, kcalReferencia, admiteObjetivo, ACTIVIDADES, ACTIVIDAD_NOMBRE, OBJETIVOS, OBJETIVO_NOMBRE } from '../core/calorias.js';
import { KCAL_MIN, KCAL_MAX } from '../core/portions.js';
import { diaValido } from '../core/compat.js';
import { num } from '../core/shopping.js';
import * as S from '../core/state.js';
import { abrirHoja, cerrarHoja, refrescarHoja } from './sheet.js';
import { TEXTO_INFO } from './score-view.js';
import { PRECIOS_INFO } from '../data/precios-info.js';
import { REPARTOS, REPARTO_DEFECTO } from '../core/portions.js';
import { abrirImprimirMenu } from './menu-print.js';
import { ESTADOS, ANIOS_MIN, ANIOS_MAX, perfilDe, protConPeso, META_PROT } from '../data/targets.js';
import { seccionExportarImportar } from './config-share-view.js';
import { SUPLEMENTOS } from '../data/foods.js';
import { PRODUCTOS } from '../data/purchase.js';
import { etiquetaSemana } from '../core/week.js';
import { MAX_GUARDADAS, LARGO_NOMBRE_GUARDADA, validarPresupuesto } from '../core/storage.js';
import { pesos, costosLista } from '../core/costs.js';
import { costoPorModo, costoConCenas, modoQueCabe, MODOS_POR_VARIEDAD } from '../core/presupuesto.js';

const mensajes = new Map(); // id persona → mensaje en línea de kcal
const stepper = new Map(); // id persona → { timer, base, entryId }

const ESTADO_NOMBRE = { embarazo1: 'Embarazo, 1.er trimestre', embarazo2: 'Embarazo, 2.º trimestre', embarazo3: 'Embarazo, 3.er trimestre', lactancia: 'Lactancia' };
const calculadoraAbierta = new Set(); // ids de persona con la calculadora desplegada

// Un campo de texto se guarda al salir de él («change»), y guardar vuelve a dibujar la ficha. Si se sale
// tocando otro campo o un botón (la edad, la flecha «siguiente»), ese toque caía sobre algo que ya no
// existía: la edad escrita se perdía y la flecha no avanzaba. Se guarda después del toque (al soltar el
// dedo, tras el clic) y el foco vuelve al campo tocado.
let punteroAbajo = false;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => { punteroAbajo = true; }, true);
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { punteroAbajo = false; }, true);
}
export function trasToque(guardar) {
  return (e) => {
    const correr = () => {
      const fk = document.activeElement?.dataset?.fk;
      guardar(e);
      if (!fk) return;
      const el = document.querySelector(`[data-fk="${CSS.escape(fk)}"]`);
      if (el && el !== document.activeElement) el.focus({ preventScroll: true });
    };
    if (punteroAbajo) document.addEventListener('pointerup', () => setTimeout(correr, 0), { once: true, capture: true });
    else setTimeout(correr, 0);
  };
}
// En la vista sencilla, sin peso ni estatura, la calculadora abre desplegada (es el camino para una cifra
// propia) salvo que se haya cerrado.
const calculadoraCerrada = new Set();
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
  kcalInput.addEventListener('change', trasToque(() => {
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
  }));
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
    const msgNumId = `${id}-msg`;
    // El aviso de «fuera de rango» va ligado al campo: el lector de pantalla lo lee y marca el campo.
    const input = h('input', {
      id, type: 'text', inputmode: entero ? 'numeric' : 'decimal', autocomplete: 'off', class: 'num-input', 'data-fk': `${clave}-${p.id}`,
      placeholder: clave === 'anios' ? 'Opcional' : '',
      ...(msg ? { 'aria-invalid': 'true', 'aria-describedby': msgNumId } : {}),
    });
    input.value = p[clave] === null ? '' : decimal(p[clave]);
    input.addEventListener('change', trasToque(() => {
      const v = leerNumero(input.value);
      if (v === undefined || (v !== null && (v < min || v > max))) {
        mensajes.set(`${p.id}:${clave}`, `Escribe un número entre ${num(min)} y ${num(max)}.`);
        ctx.refrescar();
        return;
      }
      mensajes.delete(`${p.id}:${clave}`);
      const val = v === null ? null : entero ? Math.round(v) : Math.round(v * 10) / 10;
      // Edad de un niño o adolescente sin peso ni estatura: sus calorías pasan a las de referencia para su
      // edad (si no, comería porciones de adulto). Se pueden cambiar en «Calorías».
      const ref = clave === 'anios' && val !== null && !(p.peso && p.estatura) ? kcalReferencia({ ...p, anios: val }) : null;
      if (ref && val !== p[clave]) {
        actualizar({ anios: val, kcal: acotar(ref) }, `${nombreDe(p, i)} · edad`, `${nombreDe(p, i)}: ${num(acotar(ref))} kcal al día, las de referencia para ${val} años`);
        return;
      }
      if (val !== p[clave]) actualizar({ [clave]: val }, `${nombreDe(p, i)} · ${etiqueta.toLowerCase()}`, null);
    }));
    return h('div', { class: 'campo-num' },
      h('label', { for: id, text: etiqueta }),
      h('span', { class: 'campo-num-control' }, input, h('span', { class: 'campo-unidad', text: unidad })),
      msg ? h('p', { id: msgNumId, class: 'mensaje-linea', text: msg }) : null);
  };
  const pf = perfilDe(p);
  const puedeEstado = p.genero === 'M' && ['14-18', '19-50'].includes(pf.edad);
  const estadoSel = h('select', {
    class: 'select', 'data-fk': `estado-${p.id}`, 'aria-label': 'Embarazo o lactancia',
    onchange: (e) => actualizar({ estado: e.target.value || null }, `${nombreDe(p, i)} · embarazo o lactancia`, e.target.value ? ESTADO_NOMBRE[e.target.value] : 'Sin embarazo ni lactancia'),
  }, h('option', { value: '', text: 'Sin embarazo ni lactancia' }), ESTADOS.map((x) => h('option', { value: x, text: ESTADO_NOMBRE[x], selected: p.estado === x })));
  const seccionEstado = puedeEstado ? h('div', { class: 'campo-estado' }, estadoSel,
    p.estado ? h('p', { class: 'nota-campo', text: `Suma ${num({ embarazo1: 0, embarazo2: 340, embarazo3: 452, lactancia: 330 }[p.estado])} kcal a la calculadora y cuenta 400 µg de ácido fólico del suplemento prenatal. El hierro adicional lo indica el médico.` }) : null) : null;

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
    class: 'calculadora', open: calculadoraAbierta.has(p.id) || (!verDetalles() && !(p.peso && p.estatura) && !calculadoraCerrada.has(p.id)),
    ontoggle: (e) => { if (e.target.open) { calculadoraAbierta.add(p.id); calculadoraCerrada.delete(p.id); } else { calculadoraAbierta.delete(p.id); calculadoraCerrada.add(p.id); } },
  },
  // El estado se guarda ya en el clic (antes del evento toggle), por si la vista se vuelve a dibujar entre medias.
  h('summary', {
    'data-fk': `calc-${p.id}`,
    onclick: (e) => { if (e.currentTarget.parentElement.open) { calculadoraAbierta.delete(p.id); calculadoraCerrada.add(p.id); } else { calculadoraAbierta.add(p.id); calculadoraCerrada.delete(p.id); } },
  }, h('span', { class: 'plegable-titulo' }, h('span', { class: 'plegable-nombre', text: 'Calcular calorías y proteína' }),
    h('span', { class: 'plegable-resumen', text: sug ? `Sugeridas: ${num(sugA)} kcal${p.protPorKg ? ' · entrena' : ''}` : 'Con peso, estatura y actividad física' }))),
  h('div', { class: 'plegable-cuerpo' },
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
        cls: sugA === p.kcal ? '' : 'btn-primario',
        attrs: { disabled: sugA === p.kcal, 'data-fk': `usar-kcal-${p.id}` },
        onClick: () => { mensajes.delete(p.id); actualizar({ kcal: sugA }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(sugA)}`); },
      }))
    : h('p', { class: 'nota-campo', text: 'Para calcular, escribe la edad, el peso y la estatura.' }),
  h('label', { class: 'campo-select' }, h('span', { text: 'Meta de proteína' }), protSel),
  p.protPorKg ? h('p', { class: 'nota-campo', text: protDia ? `≈ ${num(protDia)} g de proteína al día (hasta un 33 % de las calorías).` : 'Escribe el peso para usar esta meta.' }) : null));
  const nombreInput = h('input', { type: 'text', class: 'nombre-input', placeholder: 'Nombre (opcional)', maxlength: '40', 'data-fk': `nombre-${p.id}`, 'aria-label': `Nombre de la persona ${i + 1}` });
  nombreInput.value = p.nombre;
  nombreInput.addEventListener('change', trasToque(() => {
    const v = nombreInput.value.trim().slice(0, 40);
    if (v !== p.nombre) actualizar({ nombre: v }, `Nombre de ${nombreDe(p, i)}`, null);
  }));
  return h('li', { class: 'persona' },
    h('div', { class: 'persona-cab' }, nombreInput),
    p.revisar ? h('p', { class: 'revisar', role: 'note' }, icon('alert'), ' Revisa estos datos') : null,
    h('div', { class: 'segmentado', role: 'group', 'aria-label': 'Género' }, genero('H'), genero('M')),
    h('div', { class: 'fila-edad' }, campoNumero('anios', 'Edad', 'años', ANIOS_MIN, ANIOS_MAX, { entero: true }),
      p.anios === null ? h('p', { class: 'nota-campo', text: 'Sin edad cuenta como adulto. Pon la edad de niños y mayores de 50: cambia sus porciones.' }) : null),
    seccionEstado,
    plegarKcal(p, origenKcal(p, sugA), verDetalles() ? null : calc, h('div', { class: 'kcal-fila' },
      h('label', { for: kid, class: 'kcal-label', text: verDetalles() ? 'Calorías diarias' : 'O ajústalas a mano' }),
      h('div', { class: 'kcal-control' },
        btn('Restar 50 kcal', { icon: 'minus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(-50), attrs: { 'data-fk': `menos-${p.id}` } }),
        kcalInput,
        btn('Sumar 50 kcal', { icon: 'plus', soloIcono: true, cls: 'btn-icono', onClick: () => paso(50), attrs: { 'data-fk': `mas-${p.id}` } })),
      mensajes.has(p.id) ? h('p', { id: msgId, class: 'mensaje-linea', text: mensajes.get(p.id) }) : null,
      verDetalles() ? null : h('p', { class: 'nota-campo atajos-titulo', text: 'Valores de referencia de un adulto:' }),
      h('div', { class: 'atajos', role: 'group', 'aria-label': 'Atajos de calorías' },
        // Con peso y estatura, la cifra de la calculadora es una opción más (y la primera).
        [...(sugA && ![1500, 1900, 2400].includes(sugA) ? [sugA] : []), 1500, 1900, 2400].map((k) => h('button', {
          type: 'button', class: `chip chip-mini ${k === sugA ? 'chip-calculada' : ''}`, 'aria-pressed': String(p.kcal === k), 'data-fk': k === sugA ? `atajo-${p.id}-calc` : `atajo-${p.id}-${k}`,
          'aria-label': k === sugA ? `${num(k)}, calculadas con peso y estatura` : undefined,
          onclick: () => { mensajes.delete(p.id); if (p.kcal !== k) actualizar({ kcal: k }, `${nombreDe(p, i)} · kcal`, `Calorías de ${nombreDe(p, i)}: ${num(k)}`); },
        }, k === sugA ? [h('span', { class: 'chip-etiqueta', text: 'Calculadas' }), num(k)] : num(k)))),
      h('p', { class: 'nota-campo', text: sugA
        ? (p.kcal === sugA ? 'Calculadas con su peso, estatura, edad y actividad.' : `Con su peso, estatura, edad y actividad le corresponden unas ${num(sugA)} kcal.`)
        : kcalReferencia(p) && acotar(kcalReferencia(p)) === p.kcal ? `Las de referencia para ${p.anios} años (talla y peso medianos). Con su peso y estatura, abre «Calcular calorías y proteína».`
          : 'Valores de referencia. Para ajustarlos, abre «Calcular calorías y proteína».' })),
    verDetalles() ? calc : null),
    seccionExcluye(p, i, actualizar),
    seccionFuera(p, i, actualizar),
    seccionDeporte(p, i, actualizar),
    ctx.duplicar || ctx.quitar ? h('div', { class: 'persona-acciones' },
      ctx.duplicar ? btn('Duplicar', { icon: 'copy', onClick: () => ctx.duplicar(p, i), attrs: { disabled: total >= MAX_PERSONAS, 'data-fk': `duplicar-${p.id}`, 'aria-label': `Duplicar a ${nombreDe(p, i)}` } }) : null,
      ctx.quitar ? btn('Quitar del hogar', { cls: 'btn-peligro', onClick: () => ctx.quitar(p, i), attrs: { disabled: total <= 1, 'data-fk': `quitar-${p.id}`, 'aria-label': `Quitar a ${nombreDe(p, i)} del hogar` } }) : null) : null);
}

// Deporte y suplementos, plegado: la creatina (y cuándo no se usa). Quien no entrena no necesita abrirlo;
// la proteína por kg de peso está en «Calcular calorías y proteína».
const deporteAbierto = new Set();
function seccionDeporte(p, i, actualizar) {
  const sinSup = esMenor(p) || (p.excluye ?? []).includes('suplementos') || exclusionesHogar().includes('suplementos');
  const motivo = esMenor(p) ? 'No se usa en menores de 18 años.' : 'No se usa con «Sin suplementos».';
  return h('details', {
    class: 'calculadora deporte', open: deporteAbierto.has(p.id),
    ontoggle: (e) => { if (e.target.open) deporteAbierto.add(p.id); else deporteAbierto.delete(p.id); },
  },
  h('summary', { 'data-fk': `deporte-${p.id}` }, h('span', { class: 'plegable-titulo' }, h('span', { class: 'plegable-nombre', text: 'Deporte y suplementos' }),
    h('span', { class: 'plegable-resumen', text: [p.protPorKg ? `Entrena (proteína ${String(p.protPorKg).replace('.', ',')} g/kg)` : null, p.suplementos ? 'Creatina 3 g al día' : null].filter(Boolean).join(' · ') || 'Solo si entrena o usa creatina' }))),
  h('div', { class: 'plegable-cuerpo' },
    h('p', { class: 'nota-campo', text: 'Para comer sano no hace falta nada de esto. Si entrena, la proteína por kg de peso se pone en «Calcular calorías y proteína».' }),
    h('label', { class: 'interruptor' },
      h('input', {
        type: 'checkbox', role: 'switch', checked: p.suplementos, 'data-fk': `sup-${p.id}`, disabled: sinSup,
        onchange: (e) => actualizar({ suplementos: e.target.checked }, `${nombreDe(p, i)} · creatina`, `Creatina de ${nombreDe(p, i)}: ${e.target.checked ? 'sí' : 'no'}`),
      }),
      h('span', { text: 'Uso de creatina' })),
    h('p', { class: 'nota-campo nota-creatina', text: sinSup ? motivo : `${num(SUPLEMENTOS[0].gramosDia)} g al día, solo si la persona la usa o se la recomendaron (no hace falta para comer sano). Aparece en las porciones y en la lista (frasco de 300 g${PRODUCTOS.creatina?.precio ? `, ~${PRODUCTOS.creatina.precio}` : ''}; dura ~${Math.floor(300 / (SUPLEMENTOS[0].gramosDia * 7))} semanas por persona).` })));
}

// Alimentos que no come esta persona: el menú sigue siendo el del hogar y solo a ella se le cambia lo que
// no come (core/persona-dia.js). Lo que el hogar entero no come (Ajustes → Menú y comidas) ya no se sirve.
const excluyeAbierta = new Set();
const AYUDA_EXCLUYE = {
  pescado: 'Su pescado pasa a pollo o cerdo, y la bebida proteica a bebida de almendras o proteína vegetal. Su nota semanal marcará falta de omega-3 (EPA y DHA); un suplemento de algas lo cubre (consulta al médico).',
  lacteos: 'La leche y el yogur de la cena pasan a agua con proteína vegetal; el queso del desayuno, a huevos o fríjoles.',
  huevo: 'Los huevos del desayuno pasan a fríjoles o queso.',
  vegetariano: 'Sin carne ni pescado; con huevo y lácteos. La proteína del almuerzo pasa a soya texturizada, lentejas, fríjoles, garbanzos o huevo.',
  frutos_secos: 'El maní y las almendras del desayuno pasan a semillas; la granola (suele llevarlos), a avena; la bebida de almendras, a otra.',
  suplementos: 'Sin polvos de proteína ni creatina: su cena lleva yogur griego, o su almuerzo, más soya o legumbre.',
};
const MENOR_SIN_SUPLEMENTOS = 'Siempre en menores de 18 años: a los niños no se les dan polvos de proteína ni creatina. Su cena lleva yogur griego en su lugar.';
function seccionExcluye(p, i, actualizar) {
  const hogar = exclusionesHogar();
  const actual = p.excluye ?? [];
  const alternar = (e) => {
    const sigue = actual.includes(e) ? actual.filter((x) => x !== e) : [...actual, e];
    actualizar({ excluye: sigue }, `${nombreDe(p, i)} · ${EXCLUSION_NOMBRE[e].toLowerCase()}`,
      `${nombreDe(p, i)}: ${EXCLUSION_NOMBRE[e].toLowerCase()} ${actual.includes(e) ? 'quitado' : '(su plato cambia solo para esa persona)'}`);
  };
  const resumen = actual.length ? actual.map((e) => EXCLUSION_NOMBRE[e]).join(' · ') : 'Sin restricciones: come el mismo menú que el resto del hogar';
  return h('details', {
    class: 'calculadora excluye', open: excluyeAbierta.has(p.id),
    ontoggle: (e) => { if (e.target.open) excluyeAbierta.add(p.id); else excluyeAbierta.delete(p.id); },
  },
  h('summary', {
    'data-fk': `excluye-${p.id}`,
    onclick: (e) => { if (e.currentTarget.parentElement.open) excluyeAbierta.delete(p.id); else excluyeAbierta.add(p.id); },
  }, h('span', { class: 'plegable-titulo' }, h('span', { class: 'plegable-nombre', text: 'Solo esta persona no come' }),
    h('span', { class: 'plegable-resumen', text: resumen }))),
  h('div', { class: 'plegable-cuerpo' },
    h('p', { class: 'nota-campo', text: 'El menú del hogar no cambia: solo a esta persona se le reemplaza lo que no come por lo más parecido. El menú y las porciones muestran cada cambio.' }),
    h('ul', { class: 'opciones-lista' }, EXCLUSIONES.map((e) => {
      const delHogar = hogar.includes(e);
      const fija = e === 'suplementos' && esMenor(p);
      const idDet = uid('ex');
      return h('li', {}, h('button', {
        type: 'button', class: 'opcion-fila opcion-interruptor', role: 'switch', 'aria-checked': String(delHogar || actual.includes(e)),
        'aria-describedby': idDet, disabled: delHogar || fija, 'data-fk': `excluye-${p.id}-${e}`, onclick: () => alternar(e),
      },
      h('span', { class: 'opcion-texto' }, h('span', { class: 'opcion-nombre', text: EXCLUSION_NOMBRE[e] }),
        h('span', { class: 'opcion-detalle', id: idDet, text: delHogar ? 'Ya no se come en todo el hogar (Ajustes → No se come en todo el hogar).' : fija ? MENOR_SIN_SUPLEMENTOS : AYUDA_EXCLUYE[e] })),
      h('span', { class: 'switch-marca', 'aria-hidden': 'true' })));
    }))));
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
  }, h('span', { class: 'plegable-titulo' }, h('span', { class: 'plegable-nombre', text: 'Comidas fuera de casa' }),
    h('span', { class: 'plegable-resumen summary-cuenta', text: n ? COMIDAS.filter((c) => p.fuera[c]?.length).map((c) => `${COMIDA_NOMBRE[c]} ${textoDias(p.fuera[c])}`).join(' · ') : 'Todas en casa' }))),
  h('div', { class: 'plegable-cuerpo' },
  h('p', { class: 'nota-campo', text: 'Toca las comidas que hace fuera de casa: no se sirven ni se compran. La nota del día las cuenta como si comiera el menú.' }),
  h('table', { class: 'tabla-fuera' },
    h('thead', {}, h('tr', {}, h('td'), DIAS.map((d) => h('th', { scope: 'col', title: DIA_NOMBRE[d], text: DIA_CORTO[d] })))),
    h('tbody', {}, COMIDAS.map((c) => h('tr', {}, h('th', { scope: 'row' }, h('abbr', { title: COMIDA_NOMBRE[c], text: { desayuno: 'Desay.', almuerzo: 'Alm.', cena: 'Cena' }[c] })), DIAS.map((d) => {
      const fuera = !enCasa(p, d, c);
      return h('td', {}, h('button', {
        type: 'button', class: `dia-fuera ${fuera ? 'activo' : ''}`, 'aria-pressed': String(fuera), 'data-fk': `fuera-${p.id}-${c}-${d}`,
        'aria-label': `${COMIDA_NOMBRE[c]} del ${DIA_NOMBRE[d].toLowerCase()} fuera de casa`, onclick: () => alternar(c, d),
      }, fuera ? icon('close') : null));
    })))))));
}

// ── Personas: lista resumida + detalle (como la vista Menú). En escritorio, la lista a la izquierda y la
// tarjeta de la elegida a la derecha; en móvil, la tarjeta se abre en una hoja con «‹ 3 de 8 ›».
let personaElegida = null;
// De dónde salen las calorías: calculadas con su peso y estatura, las de referencia para su edad o un valor
// de referencia de adulto (que conviene calcular: cada persona es distinta).
function origenKcal(p, sugA) {
  if (sugA && p.kcal === sugA) return 'calculadas';
  const ref = kcalReferencia(p);
  if (ref && acotar(ref) === p.kcal) return `de referencia para ${p.anios} años`;
  return sugA ? 'ajustadas a mano' : 'de referencia: calcúlalas';
}
// Vista sencilla: las calorías, plegadas bajo «Calorías: 1.900 al día · calculadas». Dentro, primero la
// calculadora (peso, estatura y actividad) y después el ajuste a mano con los valores de referencia.
function plegarKcal(p, origen, ...partes) {
  if (verDetalles()) return partes.filter(Boolean);
  return h('details', { class: 'plegable plegable-kcal', open: kcalAbiertas.has(p.id), ontoggle: (e) => { if (e.currentTarget.open) kcalAbiertas.add(p.id); else kcalAbiertas.delete(p.id); } },
    h('summary', { 'data-fk': `kcal-plegable-${p.id}` }, h('span', { class: 'plegable-titulo', text: 'Calorías' }),
      h('span', { class: `plegable-resumen ${origen.startsWith('de referencia:') ? 'kcal-sin-calcular' : ''}`, text: `${num(p.kcal)} al día · ${origen}` })),
    ...partes.filter(Boolean));
}
const kcalAbiertas = new Set();
const ESCRITORIO = typeof matchMedia === 'function' ? matchMedia('(min-width: 900px)') : { matches: false, addEventListener() {} };
let hojaPersonaAbierta = false;

const ESTADO_CORTO = { embarazo1: 'Embarazo (1.er trim.)', embarazo2: 'Embarazo (2.º trim.)', embarazo3: 'Embarazo (3.er trim.)', lactancia: 'Lactancia' };
// En la vista sencilla, sin las calorías (están en la tarjeta de la persona, en «Calorías»).
// Sin edad cuenta como adulto (metas de 19 a 50 años): «Hombre · adulto», no «sin edad».
// Sin nombre, la fila dice lo que falta (la edad cambia las porciones de un niño), sin «toca»: sirve también con
// ratón; con nombre, como siempre.
const resumenPersona = (p) => {
  const g = p.genero === 'M' ? 'Mujer' : 'Hombre';
  const adulto = p.genero === 'M' ? 'adulta' : 'adulto';
  const kcal = verDetalles() ? `${num(p.kcal)} kcal` : null;
  if (!p.nombre) {
    const base = p.anios !== null ? `${g} · ${p.anios} años` : `${g} ${adulto}`;
    return [base, kcal, `falta nombre${p.anios === null ? ' y edad' : ''}`].filter(Boolean).join(' · ');
  }
  return [g, p.anios !== null ? `${p.anios} años` : adulto, kcal].filter(Boolean).join(' · ');
};
// Días en rangos: «Lu–Vi», «Lu, Mi y Vi», «Sa–Do».
export function textoDias(ds) {
  const idx = DIAS.map((d, j) => (ds.includes(d) ? j : -1)).filter((j) => j >= 0);
  const tramos = [];
  for (const j of idx) { const t = tramos[tramos.length - 1]; if (t && t[1] === j - 1) t[1] = j; else tramos.push([j, j]); }
  const partes = tramos.flatMap(([a, b]) => (b - a >= 2 ? [`${DIA_CORTO[DIAS[a]]}–${DIA_CORTO[DIAS[b]]}`] : DIAS.slice(a, b + 1).map((d) => DIA_CORTO[d])));
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0];
}
function extrasPersona(p) {
  const fuera = COMIDAS.filter((c) => p.fuera?.[c]?.length).map((c) => `${COMIDA_NOMBRE[c].toLowerCase()} fuera ${textoDias(p.fuera[c])}`);
  const t = [p.estado ? ESTADO_CORTO[p.estado] : null, ...(p.excluye ?? []).filter((e) => !(e === 'suplementos' && esMenor(p))).map((e) => EXCLUSION_NOMBRE[e].toLowerCase()), p.protPorKg ? 'entrena' : null, ...fuera, p.suplementos ? 'creatina' : null].filter(Boolean).join(' · ');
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
    // El número de personas ya se ve en la lista; con detalles, la línea suma las calorías del hogar.
    verDetalles() ? h('p', { class: 'personas-total', text: `Hogar: ${personas.length} ${personas.length === 1 ? 'persona' : 'personas'} · ${num(total)} kcal al día` }) : null);
}

let refrescarAjustes = () => {};

// Móvil: la tarjeta de la persona elegida en una hoja, con «‹ anterior · siguiente ›» en la cabecera.
function abrirHojaPersona(app, ctx, opener) {
  hojaPersonaAbierta = true;
  abrirHoja((cuerpo, hoja) => {
    const ps = app.hogar();
    let i = ps.findIndex((p) => p.id === personaElegida);
    if (i < 0) { i = 0; personaElegida = ps[0].id; }
    // Antes de cambiar de persona, el campo abierto se guarda (blur → change): en el teléfono el toque
    // puede llegar antes que el change, y al quitar el campo del DOM ya no se guardaría.
    const ir = (d) => { document.activeElement?.blur?.(); personaElegida = ps[i + d].id; refrescarHoja(); hoja.titulo.focus(); };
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
  enBienvenida = false;
  root.append(h('h1', { tabindex: '-1', text: 'Ajustes' }));
  const pend = app.pendientes();
  root.append(vistaHogar(app, {
    trasPersonas: pend.length ? h('p', { class: 'aviso-pendientes', role: 'note' }, icon('alert'),
      h('span', { text: `${pend.length} ${pend.length === 1 ? 'día' : 'días'} por revisar` }),
      h('button', { type: 'button', class: 'btn-enlace', onclick: () => app.irA('menu', { dia: pend[0] }) }, `Ir al ${DIA_NOMBRE[pend[0]].toLowerCase()}`)) : null,
    // Pasar a otro dispositivo se usa una vez: abajo, tras «Más información»; arriba, lo que se ajusta.
    final: [seccionExportarImportar(app), seccionRestablecer(app)],
  }));
}

// En la bienvenida, el menú inicial elegido se aplica en el acto a esta semana (aún no se ha visto).
let enBienvenida = false;
// En la bienvenida basta con las personas: el resto (menú, cenas, presupuesto) va plegado; importar, a la vista.
// Se recuerda si se abrió, porque la vista se repinta con cada cambio.
let masOpcionesAbierto = false;
function plegarEnBienvenida(bienvenida, nodos) {
  if (!bienvenida) return nodos;
  return [h('details', { class: 'bienvenida-mas', 'data-fk': 'bienvenida-mas', open: masOpcionesAbierto || undefined, ontoggle: (e) => { masOpcionesAbierto = e.currentTarget.open; } },
    h('summary', {}, 'Más opciones ', h('span', { class: 'bienvenida-mas-sub', text: '(puedes cambiarlas después en Ajustes)' })),
    ...nodos)];
}

// Personas del hogar y filas de ajustes, con el detalle en una hoja (móvil) o a la derecha (escritorio).
// La usan Ajustes y la bienvenida. filas: ajustes de «Menú y comidas»; trasPersonas y final: lo que
// va tras la lista de personas y al final del índice.
export function vistaHogar(app, { filas = ['exclusiones', 'menu', 'cenas', 'presupuesto', 'guardadas', 'reparto', 'vista'], trasPersonas = null, final = null, bienvenida = false } = {}) {
  enBienvenida = bienvenida;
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
  const irPersona = (d) => {
    document.activeElement?.blur?.(); // guarda el campo abierto antes de cambiar de persona
    personaElegida = personas[iSel + d].id;
    refrescarAjustes();
    requestAnimationFrame(() => document.getElementById('persona-detalle-titulo')?.focus());
  };
  const elegir = (id, opener) => {
    personaElegida = id;
    ajusteElegido = null;
    if (escritorio) refrescarAjustes(); else abrir(opener);
  };
  const anadir = (opener) => {
    app.commit((st) => S.anadirPersona(st), 'Añadir persona', { aviso: avisoHogar('Persona añadida') });
    const ps = app.hogar();
    personaElegida = ps[ps.length - 1].id;
    ajusteElegido = null;
    if (escritorio) refrescarAjustes(); else abrir(opener);
  };
  if (ajusteElegido && (!AJUSTES[ajusteElegido] || !(['info', 'instalar'].includes(ajusteElegido) || filas.includes(ajusteElegido)))) ajusteElegido = null;
  const indice = h('div', { class: 'ajustes-indice' },
    h('h2', { class: 'ajustes-sub', id: 'personas-titulo', text: 'Personas del hogar' }),
    listaPersonas(personas, escritorio && ajusteElegido ? -1 : iSel, { elegir, anadir, escritorio }),
    trasPersonas,
    ...plegarEnBienvenida(bienvenida, [
    h('h2', { class: 'ajustes-sub', id: 'menu-ajustes-titulo', text: 'Menú y comidas' }),
    h('ul', { class: 'personas-lista ajustes-lista', 'aria-labelledby': 'menu-ajustes-titulo' }, filas.map((id) => filaAjuste(app, id, escritorio))),
    h('h2', { class: 'ajustes-sub', id: 'mas-titulo', text: 'Más información' }),
    h('ul', { class: 'personas-lista ajustes-lista', 'aria-labelledby': 'mas-titulo' }, bienvenida ? null : filaAjuste(app, 'instalar', escritorio), filaAjuste(app, 'info', escritorio),
      bienvenida ? null : h('li', {}, h('button', {
        type: 'button', class: 'persona-fila fila-ajuste', 'data-fk': 'fila-informe', 'aria-haspopup': 'dialog',
        onclick: (e) => abrirImprimirMenu(app, { opener: e.currentTarget, informe: true }),
      },
      h('span', { class: 'persona-avatar fila-ajuste-icono', 'aria-hidden': 'true' }, icon('print')),
      h('span', { class: 'persona-fila-texto' }, h('span', { class: 'persona-fila-nombre', text: 'Informe para tu nutricionista' }),
        h('span', { class: 'persona-fila-meta', text: 'Hogar, metas, nutrientes y porciones en gramos, para imprimir' })),
      icon('right'))))]),
    final);
  return (escritorio
    ? h('div', { class: 'ajustes-md' }, indice, h('div', { class: 'ajustes-detalle' }, ajusteElegido
      ? detalleAjuste(app, ajusteElegido)
      : h('section', { class: 'persona-detalle', 'aria-labelledby': 'persona-detalle-titulo' },
        h('div', { class: 'persona-detalle-cab' },
          h('h2', { class: 'ajustes-sub', id: 'persona-detalle-titulo', tabindex: '-1', text: `${nombreDe(personas[iSel], iSel)} · ${iSel + 1} de ${personas.length}` }),
          btn('Persona anterior', { icon: 'left', soloIcono: true, cls: 'btn-icono', onClick: () => irPersona(-1), attrs: { disabled: iSel === 0, 'data-fk': 'persona-ant' } }),
          btn('Persona siguiente', { icon: 'right', soloIcono: true, cls: 'btn-icono', onClick: () => irPersona(1), attrs: { disabled: iSel === personas.length - 1, 'data-fk': 'persona-sig' } })),
        h('ul', { class: 'personas personas-una', 'aria-label': `Datos de ${nombreDe(personas[iSel], iSel)}` }, tarjetaPersona(ctx, personas[iSel], iSel, personas.length)))))
    : indice);
}

// ── Índice de ajustes: filas con su valor actual que abren el detalle ───
// Móvil: el detalle en una hoja. Escritorio (≥ 900 px): en el panel derecho, como las personas.
let ajusteElegido = null; // escritorio: ajuste mostrado a la derecha (null: la persona elegida)
let repartoAbierto = false; // «Personalizado» desplegado aunque el reparto guardado sea uno de los fijos
const MODO_CORTO = { variado: 'más variedad', economico: 'más barato, con variedad', muy_economico: 'lo más barato' };
const AJUSTES = {
  exclusiones: { titulo: 'No se come en todo el hogar', icono: 'ban', panel: panelExclusiones,
    // Lo del hogar y, aparte, lo de cada persona: así no se confunden las dos listas.
    valor: (st) => {
      const hogar = st.config.exclusiones?.length ? st.config.exclusiones.map((e) => EXCLUSION_NOMBRE[e]).join(', ') : 'Nada excluido para el hogar';
      const pers = st.config.personas.map((p, i) => (p.excluye?.length ? `${nombreDe(p, i)}: ${p.excluye.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ')}` : null)).filter(Boolean);
      return [hogar, ...pers].join(' · ');
    } },
  menu: { titulo: 'Menú inicial', icono: 'plate', panel: panelMenuInicial, valor: (st) => `${MODO_NOMBRE[st.config.menuInicial]} · ${MODO_CORTO[st.config.menuInicial]}` },
  cenas: { titulo: 'Cenas', icono: 'bowl', panel: panelCenas, valor: (st) => CENAS_NOMBRE[st.config.cenas ?? 'tazon'] },
  presupuesto: { titulo: 'Presupuesto de la semana', icono: 'cart', panel: panelPresupuesto,
    valor: (st) => textoPresupuesto(st) },
  guardadas: { titulo: 'Semanas guardadas', icono: 'copy', panel: panelGuardadas,
    valor: (st) => { const n = st.guardadas?.length ?? 0; return n ? `${n} ${n === 1 ? 'guardada' : 'guardadas'}: ${st.guardadas.map((g) => g.nombre).join(', ')}` : 'Guarda una semana que le guste al hogar para repetirla'; } },
  reparto: { titulo: 'Reparto de las comidas', icono: 'pie', panel: panelReparto,
    valor: (st) => { const r = st.config.reparto ?? REPARTO_DEFECTO; return `${nombreReparto(r)} · ${pctTexto(r)} %`; } },
  vista: { titulo: 'Cantidades y detalles', icono: 'list', panel: panelVista,
    valor: (st) => (st.prefs.detalles ? 'Gramos exactos, calorías y notas' : 'Medidas de cocina · vista sencilla') },
  info: { titulo: 'Cómo se calcula', icono: 'info', panel: panelInfo, valor: () => 'Cantidades, reglas de salud y precios' },
  instalar: { titulo: 'Sin conexión e instalar', icono: 'import', panel: panelInstalar,
    valor: () => (window.__lcApp?.instalada() ? 'Instalada · abre sin conexión' : 'Abre sin conexión · instálala en el teléfono') },
};

// La fila del presupuesto dice cómo está, como las demás: «Sin tope · esta semana ~$456.100»,
// «Tope $400.000 · cabe» o «Tope $400.000 · te pasas ~$56.100». El costo: lo que se paga de esta semana.
function textoPresupuesto(st) {
  const lista = window.__lcApp?.lista;
  const costo = lista ? costosLista(lista, st.semana.compras, st.semana.parte).compra : null;
  const tope = st.config.presupuesto;
  if (!tope) return costo ? `Sin tope · esta semana ~${pesos(costo)}` : 'Sin tope';
  if (costo == null) return `Tope ${pesos(tope)}`;
  return costo > tope ? `Tope ${pesos(tope)} · te pasas ~${pesos(costo - tope)}` : `Tope ${pesos(tope)} · esta semana cabe (~${pesos(costo)})`;
}

function filaAjuste(app, id, escritorio) {
  const a = AJUSTES[id];
  return h('li', {}, h('button', {
    type: 'button', class: 'persona-fila fila-ajuste', 'data-fk': `fila-${id}`,
    'aria-current': escritorio && ajusteElegido === id ? 'true' : undefined, 'aria-haspopup': escritorio ? undefined : 'dialog',
    onclick: (e) => {
      if (!escritorio) { abrirHojaAjuste(app, id, e.currentTarget); return; }
      if (ajusteElegido !== id) repartoAbierto = false;
      ajusteElegido = id;
      refrescarAjustes();
    },
  },
  h('span', { class: 'persona-avatar fila-ajuste-icono', 'aria-hidden': 'true' }, icon(a.icono)),
  h('span', { class: 'persona-fila-texto' }, h('span', { class: 'persona-fila-nombre', text: a.titulo }), h('span', { class: 'persona-fila-meta', text: a.valor(app.state) })),
  icon('right')));
}

function abrirHojaAjuste(app, id, opener) {
  abrirHoja((cuerpo) => { cuerpo.append(AJUSTES[id].panel(app)); }, { titulo: AJUSTES[id].titulo, opener, clase: 'hoja-ajuste', onClose: () => { repartoAbierto = false; } });
}

function detalleAjuste(app, id) {
  return h('section', { class: 'ajuste-detalle', 'aria-labelledby': 'ajuste-detalle-titulo' },
    h('h2', { class: 'ajustes-sub', id: 'ajuste-detalle-titulo', text: AJUSTES[id].titulo }), AJUSTES[id].panel(app));
}

// Acciones raras (y una borra todo): plegadas en una línea, no dos tarjetas grandes siempre a la vista.
function seccionRestablecer(app) {
  return h('details', { class: 'ajustes-restablecer', 'data-fk': 'rest-plegado' },
    h('summary', { class: 'ajustes-sub rest-resumen', id: 'rest-titulo', text: 'Restablecer la semana o todo' }),
    h('ul', { class: 'personas-lista rest-lista', 'aria-labelledby': 'rest-titulo' },
      h('li', { class: 'rest-fila' },
        h('p', { class: 'rest-texto' }, h('strong', { text: 'Esta semana' }),
          h('span', { class: 'ayuda', text: 'Rearma la semana con el menú inicial, quita lo fijado y desmarca la lista. El hogar y los ajustes no cambian. Se puede deshacer.' })),
        btn('Restablecer semana', { onClick: () => app.commit((st) => S.restablecerSemana(st), 'Restablecer semana', { aviso: 'Semana restablecida' }), attrs: { 'data-fk': 'rest-semana' } })),
      h('li', { class: 'rest-fila' },
        h('p', { class: 'rest-texto' }, h('strong', { text: 'Todo' }),
          h('span', { class: 'ayuda', text: 'Borra el hogar, el menú, la lista, la despensa, las semanas guardadas y las preferencias de este dispositivo. Pide confirmación.' })),
        btn('Restablecer todo', { cls: 'btn-peligro', onClick: (e) => confirmarTodo(app, e.currentTarget), attrs: { 'data-fk': 'rest-todo' } }))));
}

// ── Sin conexión e instalar (sw.js) ─────────────────────────────────────
function panelInstalar(app) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const listo = !!navigator.serviceWorker?.controller;
  const pasos = app.instalada() ? 'Ya está instalada: ábrela desde su ícono.'
    : app.instalar ? null
      : ios ? 'En Safari: botón Compartir (el cuadro con la flecha) → «Agregar a inicio».'
        : 'En Chrome: menú ⋮ → «Instalar aplicación» o «Agregar a la pantalla principal». En la computadora, el ícono de instalar en la barra de direcciones.';
  return h('div', { class: 'panel-instalar' },
    h('p', { text: 'Todo se guarda en este dispositivo, así que la app también abre sin señal (por ejemplo, en el supermercado): el menú, las porciones y la lista se pueden ver y marcar. Con conexión se actualiza sola.' }),
    h('p', { class: 'ayuda-texto', 'data-fk': 'estado-sin-conexion', text: listo ? 'Lista para usar sin conexión en este dispositivo.' : 'Se prepara en esta visita: la próxima vez abrirá sin conexión.' }),
    h('p', { text: 'Instalada, se abre desde un ícono en la pantalla de inicio, a pantalla completa, como cualquier app.' }),
    app.instalar && !app.instalada() ? btn('Instalar en este dispositivo', {
      cls: 'btn-primario', attrs: { 'data-fk': 'instalar-app' },
      onClick: async () => {
        const ev = app.instalar;
        app.instalar = null;
        try { await ev.prompt(); await ev.userChoice; } catch { /* el navegador ya no lo ofrece */ }
        app.render();
      },
    }) : null,
    pasos ? h('p', { class: 'ayuda-texto', text: pasos }) : null);
}

// ── Semanas guardadas ───────────────────────────────────────────────────
// El menú de los 7 días con un nombre; «Usar» lo pone en esta semana (se puede deshacer).
export function abrirGuardadas(app, opener) {
  abrirHoja((cuerpo) => { cuerpo.append(panelGuardadas(app)); }, { titulo: AJUSTES.guardadas.titulo, opener, clase: 'hoja-ajuste' });
}

function panelGuardadas(app) {
  const gs = app.state.guardadas ?? [];
  const campo = h('input', {
    type: 'text', class: 'campo', id: 'guardada-nombre', 'data-fk': 'guardada-nombre', maxlength: String(LARGO_NOMBRE_GUARDADA),
    value: etiquetaSemana(app.state.semana.weekId).slice(0, LARGO_NOMBRE_GUARDADA), autocomplete: 'off', enterkeyhint: 'done',
  });
  const lleno = gs.length >= MAX_GUARDADAS;
  const aviso = h('p', { class: 'mensaje-linea', id: 'guardada-aviso', role: 'alert', hidden: true });
  campo.setAttribute('aria-describedby', 'guardada-aviso');
  campo.addEventListener('input', () => { aviso.hidden = true; campo.removeAttribute('aria-invalid'); });
  const form = h('form', {
    class: 'extra-form guardada-form',
    onsubmit: (e) => {
      e.preventDefault();
      const nombre = campo.value.replace(/\s+/g, ' ').trim();
      if (!nombre) { campo.focus(); return; }
      // Dos semanas con el mismo nombre no se distinguirían en la lista: se pide otro.
      if (gs.some((g) => g.nombre.toLowerCase() === nombre.toLowerCase())) {
        campo.setAttribute('aria-invalid', 'true');
        aviso.textContent = `Ya hay una semana guardada con el nombre «${nombre}»: escribe otro.`;
        aviso.hidden = false;
        campo.focus(); campo.select();
        return;
      }
      app.commit((st) => S.guardarSemana(st, nombre), `Guardar semana «${nombre}»`, { aviso: `Semana guardada: ${nombre}` });
    },
  }, h('label', { class: 'sr-only', for: 'guardada-nombre', text: 'Nombre de la semana guardada' }), campo,
  h('button', { type: 'submit', class: 'btn btn-primario', 'data-fk': 'guardar-semana', disabled: lleno }, icon('plus'), h('span', { class: 'btn-text', text: 'Guardar esta semana' })));
  const usar = (g) => {
    if (document.querySelector('.hoja-ajuste')) cerrarHoja();
    app.commit((st) => S.usarGuardada(st, g.id), `Usar semana «${g.nombre}»`, { aviso: `Esta semana tiene ahora el menú de «${g.nombre}»` });
  };
  return h('div', { class: 'panel-guardadas' },
    h('p', { class: 'ayuda-texto', text: 'Guarda el menú de esta semana para repetirlo otra semana.' }),
    form, aviso,
    // Cómo se usan, solo cuando ya hay alguna (antes explicaba un botón que aún no existía).
    gs.length && !lleno ? h('p', { class: 'ayuda-texto', 'data-fk': 'guardadas-uso', text: `«Usar en esta semana» pone ese menú en la semana en curso; lo que el hogar ya no come se cambia como en el menú inicial. Caben ${MAX_GUARDADAS}.` }) : null,
    lleno ? h('p', { class: 'ayuda-texto', text: `Ya hay ${MAX_GUARDADAS} semanas guardadas: quita una para guardar otra.` }) : null,
    gs.length ? h('ul', { class: 'personas-lista guardadas-lista' }, gs.map((g) => h('li', { class: 'rest-fila guardada-fila' },
      h('p', { class: 'rest-texto' }, h('strong', { text: g.nombre }), g.weekId && g.nombre !== etiquetaSemana(g.weekId) ? h('span', { class: 'ayuda', text: `Guardada de la ${etiquetaSemana(g.weekId).toLowerCase()}` }) : null),
      h('span', { class: 'guardada-botones' },
        btn('Usar en esta semana', { onClick: () => usar(g), attrs: { 'data-fk': `usar-${g.id}` } }),
        btn(`Quitar ${g.nombre}`, { icon: 'close', soloIcono: true, cls: 'btn-icono', attrs: { 'data-fk': `quitar-${g.id}` },
          onClick: () => app.commit((st) => S.quitarGuardada(st, g.id), `Quitar semana «${g.nombre}»`, { aviso: `«${g.nombre}» quitada` }) })))))
      : h('p', { class: 'vacio', text: 'Aún no hay semanas guardadas.' }));
}

// ── Menú inicial (§14.3) ────────────────────────────────────────────────

export function aplicarMenuASemana(app) {
  const { saltados } = S.planMenuInicial(app.state);
  const extra = saltados ? `. ${saltados} ${saltados === 1 ? 'día se dejó como estaba' : 'días se dejaron como estaban'} para no descuadrarlos` : '';
  app.commit((st) => S.aplicarMenuInicial(st), 'Aplicar menú inicial a esta semana', { aviso: `Menú inicial aplicado a esta semana${extra}` });
}

const AYUDA_MODO = {
  variado: 'La semana con mejor nota y más variedad: ninguna comida ni proteína repetida. El costo solo desempata.',
  economico: 'La semana más barata con variedad: sin comidas repetidas y pocas frutas y verduras repetidas.',
  muy_economico: 'La semana más barata que cumple las reglas de salud; el precio va antes que la variedad.',
};
const AYUDA_EXCLUSION = {
  pescado: 'Sin pescado falta omega-3 (EPA y DHA) y la nota semanal lo marca. Un suplemento de algas lo cubre (consulta al médico).',
  lacteos: 'La cena se prepara con agua y proteína vegetal; la bebida de almendras aporta el calcio.',
  huevo: 'El desayuno usa queso o fríjoles (calentado).',
  vegetariano: 'Sin carne ni pescado; con huevo y lácteos. El almuerzo lleva soya texturizada o legumbre como proteína.',
  frutos_secos: 'Sin maní, almendras, granola ni bebida de almendras (alergia frecuente en niños). El desayuno usa semillas y la cena, avena.',
  suplementos: 'Sin polvos de proteína ni creatina. La proteína pasa al almuerzo (soya texturizada o legumbres), a una cena salada (huevos, fríjoles o soya con arepa) o a yogur griego, y la semana cuesta más o menos lo mismo. Con «Sin lácteos» a la vez cuesta más.',
};

// Opción con nombre y explicación siempre visibles (tarjeta para elegir una, o interruptor).
// Lo que cuesta una opción frente a la elegida, como en los almuerzos: la elegida dice el total y las
// demás cuánto más o menos (se ahorra la resta de memoria). Bajo $1.000 de diferencia, «≈ igual».
function pintarCosto(span, valor, base, esActual) {
  span.classList.remove('mas', 'menos', 'igual');
  if (esActual || base == null) { span.textContent = `≈ ${pesos(valor)} a la semana`; return; }
  const d = valor - base;
  const tipo = Math.abs(d) < 1000 ? 'igual' : d > 0 ? 'mas' : 'menos';
  span.classList.add(tipo);
  span.textContent = tipo === 'igual' ? '≈ igual que la elegida' : `${pesos(Math.abs(d))} ${tipo === 'mas' ? 'más' : 'menos'} a la semana`;
}

function opcionFila({ fk, nombre, detalle, pulsada, interruptor = false, onClick, extra = null, pie = null }) {
  const idDet = uid('op');
  const boton = h('button', {
    type: 'button', class: `opcion-fila${interruptor ? ' opcion-interruptor' : ''}`, 'data-fk': fk, 'aria-describedby': idDet,
    ...(interruptor ? { role: 'switch', 'aria-checked': String(pulsada) } : { 'aria-pressed': String(pulsada) }),
    onclick: onClick,
  },
  interruptor ? null : h('span', { class: 'marca-radio', 'aria-hidden': 'true' }),
  h('span', { class: 'opcion-texto' }, h('span', { class: 'opcion-nombre', text: nombre }), h('span', { class: 'opcion-detalle', id: idDet }, detalle, pie)),
  interruptor ? h('span', { class: 'switch-marca', 'aria-hidden': 'true' }) : null);
  return h('li', {}, boton, extra);
}

function panelExclusiones(app) {
  const actual = app.state.config.exclusiones ?? [];
  const alternar = (e) => {
    const sigue = actual.includes(e) ? actual.filter((x) => x !== e) : [...actual, e];
    const activa = !actual.includes(e);
    app.commit((st) => S.setExclusiones(st, sigue), `${EXCLUSION_NOMBRE[e]}`, {
      aviso: activa ? `${EXCLUSION_NOMBRE[e]}: se cambiaron las comidas de la semana que lo llevaban` : `${EXCLUSION_NOMBRE[e]}: quitado`,
    });
  };
  return h('div', { class: 'panel-ajuste exclusiones' },
    h('p', { class: 'ayuda', text: 'Para todo el hogar: lo que actives sale del menú y de la lista, y el menú se ajusta para seguir cumpliendo las reglas.' }),
    h('ul', { class: 'opciones-lista' }, EXCLUSIONES.map((e) => opcionFila({
      fk: `excluir-${e}`, nombre: EXCLUSION_NOMBRE[e], detalle: AYUDA_EXCLUSION[e], pulsada: actual.includes(e), interruptor: true, onClick: () => alternar(e),
    }))),
    actual.length ? h('p', { class: 'ayuda', text: 'Revisa las etiquetas del pan, la granola y los polvos: pueden llevar leche o huevo.' }) : null);
}

// Vista sencilla (medidas de cocina) o con detalles (gramos exactos, calorías, rótulos y notas técnicas).
function panelVista(app) {
  const det = !!app.state.prefs.detalles;
  const elegir = (v) => { if (det !== v) app.commitPrefs('detalles', v); };
  return h('div', { class: 'panel-ajuste panel-vista' },
    h('p', { class: 'ayuda', text: 'Cómo se muestran las cantidades en el menú, las porciones y la lista. Las cuentas no cambian.' }),
    h('ul', { class: 'opciones-lista' },
      opcionFila({ fk: 'vista-sencilla', nombre: 'Sencilla', detalle: 'Tazas, cucharadas y palmas, y el menú como platos. Toca una cantidad para ver los gramos.', pulsada: !det, onClick: () => elegir(false) }),
      opcionFila({ fk: 'vista-detalles', nombre: 'Con detalles', detalle: 'Gramos exactos, calorías por persona y comida, rótulos del menú y notas técnicas de la lista.', pulsada: det, onClick: () => elegir(true) })));
}

// Presupuesto de la semana: con él se elige el menú inicial más variado que cabe, y la tarjeta de costo
// de la lista dice si la semana cabe. Las cuentas de cada menú: core/presupuesto.js.
function panelPresupuesto(app) {
  const st = app.state;
  const actual = st.config.presupuesto;
  const costos = costoPorModo(st);
  const iid = uid('pres'); const mid = uid('pres-msg');
  const msg = h('p', { id: mid, class: 'mensaje-linea', 'aria-live': 'polite' });
  const input = h('input', {
    id: iid, type: 'text', inputmode: 'numeric', autocomplete: 'off', class: 'presupuesto-input', 'data-fk': 'presupuesto-input',
    value: actual ? pesos(actual).slice(1) : '', placeholder: 'Por ejemplo, 400.000', 'aria-describedby': mid,
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); guardar(); } },
  });
  const guardar = () => {
    const v = validarPresupuesto(input.value.replace(/\D/g, ''));
    if (!v) { msg.textContent = 'Escribe una cifra en pesos, de $20.000 en adelante.'; input.focus(); return; }
    const m = modoQueCabe(costos, v);
    const cambia = m && m !== st.config.menuInicial;
    const aviso = !m ? `Presupuesto: ${pesos(v)}. Ningún menú cabe; el más barato cuesta ≈ ${pesos(costos.muy_economico)}`
      : cambia ? (enBienvenida ? `Presupuesto: ${pesos(v)}. Menú ${MODO_NOMBRE[m]}, el más variado que cabe` : `Presupuesto: ${pesos(v)}. Menú ${MODO_NOMBRE[m]} desde la próxima semana`)
        : `Presupuesto: ${pesos(v)}`;
    app.commit((s0) => {
      let x = S.setPresupuesto(s0, v);
      if (cambia) { x = S.setMenuInicial(x, m); if (enBienvenida) x = S.aplicarMenuInicial(x); }
      return x;
    }, 'Presupuesto de la semana', {
      // «Aplicar a esta semana» está en la hoja, como botón principal: el aviso no lo repite (lo taparía).
      aviso,
    });
    if (cambia && !enBienvenida) requestAnimationFrame(() => document.querySelector('[data-fk="presupuesto-aplicar"]')?.scrollIntoView({ block: 'center' }));
  };
  const m = actual ? modoQueCabe(costos, actual) : null;
  return h('div', { class: 'panel-ajuste panel-presupuesto' },
    h('p', { class: 'ayuda', text: 'Opcional. Con él se elige el menú más variado que cabe, y la lista te dice si la semana cabe o cuánto se pasa.' }),
    h('label', { for: iid, class: 'campo-etiqueta', text: '¿Cuánto puedes gastar a la semana? (pesos)' }),
    h('div', { class: 'presupuesto-control' }, input,
      btn('Guardar', { cls: 'btn-primario', onClick: guardar, attrs: { 'data-fk': 'presupuesto-guardar' } }),
      actual ? btn('Quitar', { onClick: () => app.commit((x) => S.setPresupuesto(x, null), 'Quitar presupuesto', { aviso: 'Presupuesto quitado' }), attrs: { 'data-fk': 'presupuesto-quitar' } }) : null),
    msg,
    h('p', { class: 'campo-etiqueta', text: 'Cuánto cuesta esta semana con cada menú (paquetes enteros):' }),
    h('ul', { class: 'presupuesto-modos' }, MODOS_POR_VARIEDAD.map((x) => h('li', { class: actual && costos[x] <= actual ? 'cabe' : '' },
      h('span', {}, MODO_NOMBRE[x], x === st.semana.menuInicial ? h('span', { class: 'presupuesto-ahora', 'data-fk': 'presupuesto-ahora', text: 'el de ahora' }) : null), h('span', { class: 'presupuesto-cifra', text: `≈ ${pesos(costos[x])}` }),
      actual ? h('span', { class: 'presupuesto-estado', text: costos[x] <= actual ? (x === m ? 'Cabe: el más variado' : 'Cabe') : 'No cabe' }) : null))),
    // Quien pone un presupuesto quiere que la compra de esta semana ya quepa: aplicar es la acción principal.
    actual && !enBienvenida && S.puedeAplicarMenu(st) ? h('div', { class: 'presupuesto-aplicar' },
      h('p', { 'data-fk': 'presupuesto-bajaria', text: `Esta semana ${costos[st.config.menuInicial] < costos[st.semana.menuInicial] ? 'bajaría' : 'pasaría'} de ≈\u00a0${pesos(costos[st.semana.menuInicial])} a ≈\u00a0${pesos(costos[st.config.menuInicial])} con el menú ${MODO_NOMBRE[st.config.menuInicial]}.` }),
      btn('Aplicar a esta semana', { cls: 'btn-primario', onClick: () => aplicarMenuASemana(app), attrs: { 'data-fk': 'presupuesto-aplicar' } })) : null,
    actual && !m ? h('p', { class: 'ayuda', text: 'Ningún menú cabe. Lo que más pesa en la cuenta son la carne, el pescado y el yogur griego. Las comidas que alguien hace fuera de casa (en su ficha) no se compran.' }) : null);
}

function panelMenuInicial(app) {
  const actual = app.state.config.menuInicial;
  const elegir = (m) => {
    if (actual === m) return;
    if (enBienvenida) {
      app.commit((st) => S.aplicarMenuInicial(S.setMenuInicial(st, m)), `Menú inicial: ${MODO_NOMBRE[m]}`, { aviso: `Menú inicial: ${MODO_NOMBRE[m]}` });
      return;
    }
    app.commit((st) => S.setMenuInicial(st, m), `Menú inicial: ${MODO_NOMBRE[m]}`, {
      aviso: `Menú inicial: ${MODO_NOMBRE[m]}. Se aplicará en la próxima semana`,
      accion: (prev, next) => (S.puedeAplicarMenu(next) ? { texto: 'Aplicar a esta semana', fn: () => aplicarMenuASemana(app) } : null),
    });
  };
  // Lo que cuesta cada menú (el mismo cálculo que el presupuesto), después de pintar: tarda un poco.
  const MODOS = ['variado', 'economico', 'muy_economico'];
  const cifrasM = Object.fromEntries(MODOS.map((m) => [m, h('span', { class: 'opcion-costo', 'data-fk': `modo-costo-${m}`, text: 'Calculando lo que cuesta…' })]));
  const stM = app.state;
  setTimeout(() => {
    if (app.state !== stM || !cifrasM.variado.isConnected) return;
    const c = costoPorModo(stM);
    for (const m of MODOS) pintarCosto(cifrasM[m], c[m], c[actual], m === actual);
  }, 30);
  return h('div', { class: 'panel-ajuste menu-inicial' },
    h('p', { class: 'ayuda', text: enBienvenida ? 'Cómo se arma el menú de esta semana y de las siguientes. Los tres cumplen las mismas reglas de salud.' : 'Cómo se arma cada semana nueva. Los tres cumplen las mismas reglas de salud.' }),
    h('ul', { class: 'opciones-lista' }, MODOS.map((m) => opcionFila({
      fk: `modo-${m}`, nombre: MODO_NOMBRE[m], detalle: AYUDA_MODO[m], pulsada: actual === m, onClick: () => elegir(m), pie: cifrasM[m],
    }))),
    !enBienvenida && S.puedeAplicarMenu(app.state)
      ? btn('Aplicar a esta semana', { cls: 'btn-primario', onClick: () => aplicarMenuASemana(app), attrs: { 'data-fk': 'aplicar-menu' } })
      : null,
    h('p', { class: 'ayuda', text: 'También se usa al restaurar un día y al restablecer la semana. Lo que marques con «Fijar» en el editor de una comida se conserva al empezar cada semana nueva; restaurar o restablecer lo quita.' }));
}

// ── Cenas: tazón o salada caliente ───────────────────────────────────────
const CENAS_NOMBRE = { tazon: 'Tazón de leche o yogur', algunas: 'Salada martes, jueves y sábado', salada: 'Salada todos los días' };
const CENAS_AYUDA = {
  tazon: 'Leche o yogur con cereal, semilla y fruta. Es la más fácil: no se cocina.',
  algunas: 'Tres noches de huevos, fríjoles o soya con arepa y verdura; las demás, tazón.',
  salada: 'Huevos, fríjoles, queso o soya con arepa o pan, verdura y fruta todas las noches.',
};
function panelCenas(app) {
  const actual = app.state.config.cenas ?? 'tazon';
  const elegir = (v) => {
    if (v === actual) return;
    app.commit((st) => S.setCenas(st, v), `Cenas: ${CENAS_NOMBRE[v]}`, { aviso: `Cenas: ${CENAS_NOMBRE[v].toLowerCase()}. Los días con la cena fijada no cambian` });
  };
  // Lo que costaría la semana con cada opción (menú inicial del hogar, paquetes enteros). Se calcula de a
  // una opción después de pintar, porque con exclusiones tarda un poco.
  const OPS = ['tazon', 'algunas', 'salada'];
  const cifras = Object.fromEntries(OPS.map((v) => [v, h('span', { class: 'opcion-costo', 'data-fk': `cenas-costo-${v}`, text: 'Calculando lo que cuesta…' })]));
  const st0 = app.state;
  // La elegida primero: las demás se dicen frente a ella.
  const orden = [actual, ...OPS.filter((v) => v !== actual)];
  let base = null;
  const calcular = (i) => {
    if (i >= orden.length || app.state !== st0 || !cifras[orden[i]].isConnected) return;
    const v = orden[i];
    const c = costoConCenas(st0, v);
    if (v === actual) base = c;
    pintarCosto(cifras[v], c, base, v === actual);
    setTimeout(() => calcular(i + 1), 0);
  };
  setTimeout(() => calcular(0), 30);
  return h('div', { class: 'panel-ajuste panel-cenas' },
    h('p', { class: 'ayuda', text: 'Cómo prefieren cenar en casa. Cambia esta semana y las siguientes, y cada día se ajusta para seguir cumpliendo.' }),
    h('ul', { class: 'opciones-lista' }, OPS.map((v) => opcionFila({
      fk: `cenas-${v}`, nombre: CENAS_NOMBRE[v], detalle: CENAS_AYUDA[v], pulsada: actual === v, onClick: () => elegir(v), pie: cifras[v],
    }))),
    h('p', { class: 'ayuda', text: `Costo con el menú ${MODO_NOMBRE[st0.config.menuInicial]?.toLowerCase() ?? ''} y paquetes enteros, sin descontar lo que hay en casa.` }),
    h('p', { class: 'ayuda', text: 'Un día también se cambia solo: en su cena, «Tipo de cena».' }));
}

// ── Reparto de las kcal entre comidas ──────────────────────────────────
const REPARTO_NOMBRE = { equilibrado: 'Equilibrado', almuerzo_fuerte: 'Almuerzo fuerte', desayuno_fuerte: 'Desayuno fuerte' };
const pctTexto = (r) => `${Math.round(r.desayuno * 100)}/${Math.round(r.almuerzo * 100)}/${Math.round(r.cena * 100)}`;
const pctLargo = (r) => `Desayuno ${Math.round(r.desayuno * 100)} %, almuerzo ${Math.round(r.almuerzo * 100)} %, cena ${Math.round(r.cena * 100)} %.`;
const igual = (a, b) => ['desayuno', 'almuerzo', 'cena'].every((c) => Math.abs(a[c] - b[c]) < 0.005);
const presetDe = (r) => Object.keys(REPARTOS).find((id) => igual(r, REPARTOS[id])) ?? null;
const nombreReparto = (r) => REPARTO_NOMBRE[presetDe(r)] ?? 'Personalizado';

function panelReparto(app) {
  const actual = app.state.config.reparto ?? REPARTO_DEFECTO;
  const preset = presetDe(actual);
  const personal = !preset || repartoAbierto;
  const aplicar = (r, nombre) => app.commit((st) => S.setReparto(st, r), `Reparto: ${nombre}`, { aviso: `Reparto de las comidas: ${pctTexto(r)} %` });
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
  const campos = personal
    ? h('div', { class: 'reparto-personal' },
      h('div', { class: 'reparto-campos' }, campo('desayuno', 'Desayuno'), campo('almuerzo', 'Almuerzo'), campo('cena', 'Cena'),
        btn('Guardar reparto', { onClick: guardar, attrs: { 'data-fk': 'reparto-usar' } })),
      aviso)
    : null;
  return h('div', { class: 'panel-ajuste reparto' },
    h('p', { class: 'ayuda', text: 'Qué parte de las calorías del día va en cada comida. Define las porciones.' }),
    h('ul', { class: 'opciones-lista' },
      Object.keys(REPARTOS).map((id) => opcionFila({
        fk: `reparto-${id}`, nombre: REPARTO_NOMBRE[id], detalle: pctLargo(REPARTOS[id]), pulsada: !personal && preset === id,
        onClick: () => {
          const abierto = repartoAbierto;
          repartoAbierto = false;
          if (preset !== id) aplicar(REPARTOS[id], REPARTO_NOMBRE[id]); else if (abierto) refrescarAjustes();
        },
      })),
      opcionFila({
        fk: 'reparto-personalizado', nombre: 'Personalizado', detalle: preset ? 'Elige tú los tres porcentajes (deben sumar 100 %).' : pctLargo(actual), pulsada: personal,
        onClick: () => { if (!personal) { repartoAbierto = true; refrescarAjustes(); } },
        extra: campos,
      })));
}

function panelInfo() {
  return h('div', { class: 'panel-ajuste info-calculo' },
    h('h3', { text: 'La nota, en sencillo' }),
    h('p', { text: 'De 0 a 100: cuánto se acerca el menú a lo que cada persona necesita. A: 90 o más (comida sana); B: 80 a 89; C: 70 a 79; D: 60 a 69; E: menos de 60. «Optimizar» busca cambios que la suban.' }),
    h('h3', { text: 'Cantidades y nota' }),
    h('p', { text: TEXTO_INFO }),
    h('h3', { text: 'Calorías de cada persona' }),
    h('p', { text: 'Adultos: Mifflin-St Jeor por el nivel de actividad (1,2 a 1,9). Niños y adolescentes (4 a 18 años): energía estimada del IOM (2005); sin su peso ni su estatura, con la talla y el peso medianos de la OMS para su edad. Embarazo: +340 kcal (2.º trimestre) o +452 (3.º); lactancia: +330. Objetivo de peso (solo adultos): bajar −15 %, subir +10 %. Se redondea a 50 kcal y se puede escribir otra cifra.' }),
    h('h3', { text: 'Metas de nutrientes' }),
    h('p', { text: 'Ingestas de referencia del IOM (EE. UU.) por edad, género, embarazo o lactancia; una persona sin edad cuenta como adulta (metas de 19 a 50 años). Proteína: según las calorías (25 a 35 % de la energía) o por kg de peso si entrena. Grasa: 25 a 33 % de la energía (regla: 20 a 35 %); grasa saturada y azúcares libres: menos del 10 %. Fibra: 16 g por cada 1.000 kcal (25 a 38 g). Sodio: hasta 2.300 mg, contando 2 g de sal de cocina al día. Omega-3 de pescado (EPA y DHA): 250 mg al día de media en la semana.' }),
    h('h3', { text: 'Reglas de salud' }),
    h('p', { text: 'Los tres menús iniciales cumplen las mismas reglas cada día (proteína, fibra, hierro, calcio, vitamina C y folato; grasa ≤ 35 %; nota ≥ 97) y en la semana (omega-3: pescado graso 2 días, salvo que el hogar no coma pescado).' }),
    h('h3', { text: 'Reparto y alimentos' }),
    h('p', { text: 'La energía de cada persona se reparte entre desayuno, almuerzo y cena según «Reparto de las comidas» (equilibrado: 30, 40 y 30 %). Composición de los alimentos: USDA FoodData Central (SR Legacy).' }),
    h('h3', { text: 'Las cifras, para tu nutricionista' }),
    h('p', { text: 'En la nota de cada día y de la semana, «Nutrientes en cifras» muestra lo que aporta el menú a cada persona frente a su meta. «Informe para tu nutricionista» (abajo, en Ajustes) lo imprime con los datos del hogar y las porciones en gramos.' }),
    PRECIOS_INFO.fuente ? h('h3', { text: 'Precios' }) : null,
    PRECIOS_INFO.fuente ? h('p', { text: `Precios estimados con datos de ${PRECIOS_INFO.fuente} (${PRECIOS_INFO.ciudad}, ${PRECIOS_INFO.semana}). Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co.` }) : null);
}

function confirmarTodo(app, opener) {
  abrirHoja((cuerpo) => {
    cuerpo.append(h('p', { text: 'Se borrarán el hogar, el menú, la lista y las preferencias. No se puede deshacer.' }),
      h('div', { class: 'lista-acciones' },
        btn('Cancelar', { onClick: () => cerrarHoja(), attrs: { 'data-autofocus': '' } }),
        btn('Borrar todo', { cls: 'btn-peligro', onClick: () => { cerrarHoja({ foco: false }); app.restablecerTodo(); } })));
  }, { titulo: '¿Restablecer todo?', opener });
}

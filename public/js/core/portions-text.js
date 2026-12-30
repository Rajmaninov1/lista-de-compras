// Menú con porciones como texto para WhatsApp (funciones puras). Mismas cantidades que la tabla de
// porciones, en peso cocido (lo que se come: lo más práctico para compartir y analizar).
// Formato de WhatsApp: *negrita*, _cursiva_.

import { DIAS, DIA_NOMBRE, COMIDAS, COMIDA_NOMBRE, nombreSeleccion } from './menu.js';
import { porcionesComida, gramosCrudos } from './portions.js';
import { escalasEnvase } from './envases.js';
import { nutrientesDia } from './nutrition.js';
import { FOOD, gramos } from '../data/foods.js';
import { enCasa } from './household.js';

const num = (x) => Math.round(x).toLocaleString('es-CO');

// Cantidad mostrada de una porción (q de porcionesComida).
export function textoCantidad(food, q) {
  if (q.u !== undefined) {
    const n = String(q.u).replace('.', ',');
    if (q.tam) return `${n} ${q.tam === 'mediano' ? 'med.' : 'peq.'}`;
    return `${n} ${q.u <= 1 ? 'ud.' : 'uds.'}`; // «0,5 ud.»: media unidad
  }
  return `${q.g} ${food.forma === 'liquido' && food.id !== 'aceite' ? 'ml' : 'g'}`;
}

// Peso aproximado de lo que se cuenta por unidades (huevos, arepas, tortillas, frutas en piezas): la parte
// que se come, sin cáscara ni semillas, con el que la app hace sus cuentas. null si va en gramos.
export function pesoUnidades(food, q) {
  if (q.u === undefined) return null;
  return `~${Math.max(5, Math.round(gramos(food, q) / 5) * 5)} g`;
}

// Peso en crudo de lo que se cocina (arroz, pasta y legumbres en seco; carnes crudas), redondeado.
export function textoCrudo(food, g) {
  const step = food.gran === 0.5 ? 5 : food.gran;
  return `${Math.max(step, Math.round(gramosCrudos(food, g) / step) * step)} g`;
}

// Texto de la cantidad de una porción x ({ food, g, q }) en el modo 'crudo' | 'cocido'.
export function cantidadPorcion(x, modo) {
  const food = FOOD[x.food];
  if (modo === 'crudo' && food.forma === 'cocido' && x.q.g !== undefined) return textoCrudo(food, x.g);
  const peso = pesoUnidades(food, x.q);
  return peso ? `${textoCantidad(food, x.q)} (${peso})` : textoCantidad(food, x.q);
}

// Nombre corto del alimento (sin la aclaración entre paréntesis).
const nombreCorto = (food) => food.nombre.replace(/\s*\(.*\)$/, '');
const nombrePersona = (p, i) => p.nombre || `Persona ${i + 1}`;

// Cantidades de varias personas en una línea: «200 g» si todos comen lo mismo; «3 / 3 / 2 / 2 uds.» si
// comparten la unidad (en el orden de las personas); si no, cada una con su unidad («1 med. / 1 peq.»).
// El peso aproximado de las unidades se agrupa igual: «3 / 2 uds. (~155 / 105 g)».
export function cantidadesJuntas(cant) {
  if (cant.every((x) => x === cant[0])) return cant.length > 1 ? `${cant[0]} c/u` : cant[0];
  const partes = cant.map((x) => x.match(/^([\d.,]+) (.+?)(?: \(~(\d+) g\))?$/));
  const unidad = (m) => (m ? m[2].replace(/^uds?\.$/, 'uds.') : null);
  const u = partes.find(Boolean) && unidad(partes.find(Boolean));
  if (partes.every((m) => !m || unidad(m) === u)) {
    const pesos = partes.some((m) => m?.[3]) ? ` (~${partes.map((m) => m?.[3] ?? '—').join(' / ')} g)` : '';
    return `${partes.map((m, i) => (m ? m[1] : cant[i])).join(' / ')} ${u}${pesos}`;
  }
  return cant.join(' / ');
}

// dias: { lun: day, … }; diasElegidos: subconjunto de DIAS; hogar: personas; modo: 'crudo' | 'cocido'.
export function textoMenuPorciones({ dias, hogar, diasElegidos = DIAS, modo = 'cocido', etiquetaSemana }) {
  const nombres = hogar.map(nombrePersona);
  const varias = hogar.length > 1;
  const lineas = [
    `*Menú y porciones · ${etiquetaSemana}*`,
    varias
      ? `Cantidades en este orden: ${hogar.map((p, i) => `${nombres[i]} (${p.genero}, ${num(p.kcal)} kcal)`).join(' / ')}`
      : `Persona: ${nombres[0]} (${hogar[0].genero}, ${num(hogar[0].kcal)} kcal)`,
    modo === 'crudo'
      ? 'Lo que se cocina va en peso crudo, para preparar (arroz, pasta y legumbres en seco; carnes crudas).'
      : 'Pesos de lo que se come: lo que se cocina va en peso cocido, listo para servir (arroz, pasta, legumbres y carnes ya cocidos).',
  ];
  for (const d of DIAS.filter((x) => diasElegidos.includes(x))) {
    const day = dias[d];
    const esc = escalasEnvase(day, d, hogar);
    lineas.push('', `*${DIA_NOMBRE[d].toUpperCase()}*`);
    for (const c of COMIDAS) {
      lineas.push(`_${COMIDA_NOMBRE[c]}:_ ${nombreSeleccion(c, day).join(' · ')}`);
      const porPersona = hogar.map((p) => porcionesComida(c, day, d, p, esc[c] ?? null));
      const fuera = hogar.map((p) => !enCasa(p, d, c));
      if (fuera.every(Boolean)) { lineas.push('• Todos comen fuera'); continue; }
      const foods = [...new Set(porPersona.flatMap((x) => x.map((y) => y.food)))];
      for (const f of foods) {
        const cant = porPersona.map((lst, i) => {
          if (fuera[i]) return 'fuera';
          const x = lst.find((y) => y.food === f);
          return x ? cantidadPorcion(x, modo) : '—';
        });
        lineas.push(`• ${nombreCorto(FOOD[f])}: ${cantidadesJuntas(cant)}`);
      }
    }
    const kcal = hogar.map((p) => num(nutrientesDia(day, d, p, esc).kcal));
    lineas.push(`Energía del día: ${kcal.join(' / ')} kcal`);
  }
  return lineas.join('\n');
}

// Enlace que abre WhatsApp (app o web) con el texto listo para elegir el chat.
export const enlaceWhatsApp = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

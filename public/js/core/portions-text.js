// Menú con porciones como texto para WhatsApp (funciones puras). Mismas cantidades que la tabla de
// porciones, en peso cocido (lo que se come: lo más práctico para compartir y analizar).
// Formato de WhatsApp: *negrita*, _cursiva_.

import { DIAS, DIA_NOMBRE, COMIDAS, nombreComida, nombreSeleccion } from './menu.js';
import { porcionesComida, gramosCrudos } from './portions.js';
import { escalasEnvase } from './envases.js';
import { FOOD, gramos } from '../data/foods.js';
import { enCasa } from './household.js';
import { cambiosComida } from './persona-dia.js';
import { EXCLUSION_NOMBRE } from '../data/exclusiones.js';
import { medidaCasera, unidadesCasera, gramosPorConteo, mediasServidas } from './medidas.js';
import { vispera, textoVispera } from './preparacion.js';
import { partesComida, fijosSemana, esPolvo, modoPolvo } from './menu-lectura.js';

// Vista sencilla (Ajustes → «Cantidades y detalles»): las cantidades en medidas de cocina en vez de gramos.
let medidasCasa = false;
export function setMedidasCasa(v) { medidasCasa = !!v; }
export const usaMedidasCasa = () => medidasCasa;
// Medida de cocina de g gramos; lo que se cuenta por piezas (naranja, mango) va en unidades. Menos de ¼ de
// unidad (12 g de arepa en una mezcla) queda en gramos: «½ unidad» sería mucho más de lo que se cuenta.
const medidaDe = (food, g, crudo, arriba = false) => medidaCasera(food.id, g, { crudo, arriba })
  ?? (food.gPorUnidad && g >= food.gPorUnidad / 4 ? unidadesCasera({ u: g / food.gPorUnidad }) : null);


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

// Cantidad de una porción para mostrar: { texto, peso, gramos }. texto: lo principal (gramos, unidades o, en
// la vista sencilla, la medida de cocina); peso: el peso aproximado de las unidades; gramos: el peso exacto
// (en la vista sencilla, lo que se ve al tocar).
export function cantidadMostrada(food, x, modo) {
  const crudo = modo === 'crudo' && food.forma === 'cocido' && x.q.g !== undefined;
  const exacto = crudo ? textoCrudo(food, x.g) : x.q.u !== undefined ? (pesoUnidades(food, x.q) ?? textoCantidad(food, x.q)) : textoCantidad(food, x.q);
  if (medidasCasa) {
    // Desde los gramos sin redondear: redondear dos veces (22 g → 20 g → ½ tajada de 28 g) se alejaba de lo contado.
    const t = x.q.u !== undefined ? unidadesCasera(x.q) : medidaDe(food, crudo ? gramosCrudos(food, x.g) : x.g, crudo);
    if (t) return { texto: t, peso: null, gramos: exacto };
  }
  if (crudo) return { texto: textoCrudo(food, x.g), peso: null, gramos: null };
  return { texto: textoCantidad(food, x.q), peso: pesoUnidades(food, x.q), gramos: null };
}

// Texto de la cantidad de una porción x ({ food, g, q }) en el modo 'crudo' | 'cocido'.
export function cantidadPorcion(x, modo) {
  const food = FOOD[x.food];
  if (medidasCasa) return cantidadMostrada(food, x, modo).texto;
  if (modo === 'crudo' && food.forma === 'cocido' && x.q.g !== undefined) return textoCrudo(food, x.g);
  const peso = pesoUnidades(food, x.q);
  return peso ? `${textoCantidad(food, x.q)} (${peso})` : textoCantidad(food, x.q);
}

// Unidades sumadas por tamaño. La fruta con tamaños se cuenta toda en medianos, como se compra (la lista
// pide un solo tamaño): las porciones pequeñas salen de partirlos.
function sumaPorTamano(food, xs) {
  const porTam = new Map();
  const med = food.tamanos?.mediano;
  for (const x of xs) {
    const enMed = med && x.q.tam;
    const tam = enMed ? 'mediano' : x.q.tam ?? '';
    const u = enMed ? (x.q.u * food.tamanos[x.q.tam]) / med : x.q.u;
    porTam.set(tam, (porTam.get(tam) ?? 0) + u);
  }
  return porTam;
}

// Cantidad para todo el hogar de un alimento (porciones x de quienes lo comen en casa), para cocinar de una
// vez: gramos en crudo de lo que se cocina (modo 'crudo'), unidades sumadas («9 uds.», «2 med. + 1 peq.»)
// o gramos/ml sumados. null si no hay porciones.
export function cantidadTotal(food, xs, modo) {
  if (!xs.length) return null;
  const porTam = xs.every((x) => x.q.u !== undefined) ? sumaPorTamano(food, xs) : null;
  if (medidasCasa) {
    // Para cocinar se redondea hacia arriba: que no falte.
    if (porTam) return [...porTam].map(([tam, u]) => unidadesCasera({ u, tam: tam || undefined }, { arriba: true })).join(' + ');
    const crudo = modo === 'crudo' && food.forma === 'cocido';
    const gDe = (x) => (x.q.g !== undefined ? x.g : gramos(food, x.q));
    // Lo que se cuenta (guayabas, tajadas, palmas): el total es la suma de lo que se sirve a cada uno,
    // no los gramos redondeados de nuevo (4 guayabas servidas, no «3½ unidades» para cocinar).
    const porConteo = crudo ? null : gramosPorConteo(food.id);
    if (porConteo) return medidaCasera(food.id, xs.reduce((t, x) => t + mediasServidas(gDe(x) / porConteo), 0) * porConteo);
    if (!crudo && medidaCasera(food.id, 1) === null && food.gPorUnidad) {
      const u = xs.reduce((t, x) => { const v = gDe(x) / food.gPorUnidad; return t + (v < 0.375 ? 0.25 : Math.round(v * 2) / 2); }, 0);
      return unidadesCasera({ u });
    }
    const g = xs.reduce((t, x) => t + (crudo ? gramosCrudos(food, x.g) : gDe(x)), 0);
    const t = medidaDe(food, g, crudo, true);
    if (t) return t;
  }
  const unidad = food.forma === 'liquido' && food.id !== 'aceite' ? 'ml' : 'g';
  const redondear = (g, step) => Math.max(step, Math.round(g / step) * step);
  if (modo === 'crudo' && food.forma === 'cocido' && xs.every((x) => x.q.g !== undefined)) {
    const step = food.gran === 0.5 ? 5 : food.gran;
    return `${redondear(xs.reduce((t, x) => t + gramosCrudos(food, x.g), 0), step)} g`;
  }
  if (porTam) {
    const n = (u) => String(u < 0.375 ? 0.25 : Math.ceil(u * 2 * 0.98) / 2).replace('.', ',');
    const partes = [...porTam].map(([tam, u]) => (tam ? `${n(u)} ${tam === 'mediano' ? 'med.' : 'peq.'}` : `${n(u)} ${u <= 1 ? 'ud.' : 'uds.'}`));
    return partes.join(' + ');
  }
  // El aceite solo va en este total (no por plato): desde los gramos exactos, para no sumar el redondeo de cada persona.
  if (food.alCocinar) {
    const step = food.gran === 0.5 ? 5 : food.gran;
    return `${redondear(xs.reduce((t, x) => t + x.g, 0), step)} ${unidad}`;
  }
  if (xs.every((x) => x.q.g !== undefined)) return `${xs.reduce((t, x) => t + x.q.g, 0)} ${unidad}`;
  return `~${redondear(xs.reduce((t, x) => t + gramos(food, x.q), 0), 5)} g`;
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

// «Julián», «Julián y Ana», «Julián, Ana y Sofía».
const unirY = (ns) => (ns.length < 2 ? ns[0] ?? '' : `${ns.slice(0, -1).join(', ')} y ${ns[ns.length - 1]}`);
// Como en Porciones: «Persona 3 y Persona 4» se acorta a «Personas 3 y 4».
const listaNombres = (ns) => (ns.length > 1 && ns.every((n) => /^Persona \d+$/.test(n)) ? `Personas ${unirY(ns.map((n) => n.slice(8)))}` : unirY(ns));
const EMOJI_COMIDA = { desayuno: '🍳', almuerzo: '🍲', cena: '🌙' };

// Agrupa a las personas (índices) por una clave; conserva el orden de aparición.
function agrupar(indices, clave) {
  const grupos = new Map();
  for (const i of indices) {
    const k = clave(i);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(i);
  }
  return [...grupos.entries()];
}

// Texto para WhatsApp, pensado para leerse en el teléfono: por cada comida, primero lo que es igual
// para todos y luego lo de cada persona (las que comen igual van juntas, con su nombre), en vez de
// cantidades en fila «3 / 3 / 2 / 2» que obligan a recordar el orden.
// dias: { lun: day, … }; diasElegidos: subconjunto de DIAS; hogar: personas; modo: 'crudo' | 'cocido'.
// La semana solo con los platos (una línea por comida): corto, para el chat de la familia. Las cantidades
// van en el texto de un día o con «Con cantidades».
// Como la tarjeta del menú: el principal primero (en negrita) y los nombres cortos; lo que se repite los
// 7 días va una sola vez, arriba («Toda la semana»), con cómo se toman los polvos.
export function textoMenuPlatos({ dias, hogar, etiquetaSemana }) {
  const nombres = hogar.map(nombrePersona);
  const lineas = ['*MENÚ DE LA SEMANA*', etiquetaSemana];
  const fijos = fijosSemana(dias);
  const y = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
  const lineaFija = (c) => {
    const ps = partesComida(c, dias.lun).filter((p) => fijos[c].has(p.ranura));
    if (!ps.length) return null;
    const polvos = ps.filter((p) => esPolvo(c, dias.lun, p.ranura));
    const otros = ps.filter((p) => !polvos.includes(p));
    const partes = [
      otros.length ? y(otros.map((p) => p.nombre.toLowerCase())) : null,
      polvos.length ? `${y(polvos.map((p) => p.nombre.toLowerCase()))}, en polvo, ${modoPolvo(polvos.length)}` : null,
    ].filter(Boolean);
    return `• ${{ desayuno: 'En el desayuno', almuerzo: 'En el almuerzo', cena: 'En la cena' }[c]}: ${partes.join('; ')}`;
  };
  const fijasTxt = COMIDAS.map(lineaFija).filter(Boolean);
  if (fijasTxt.length) lineas.push('', '*Toda la semana*', ...fijasTxt);
  for (const d of DIAS) {
    const day = dias[d];
    lineas.push('', `*${DIA_NOMBRE[d]}*`);
    for (const c of COMIDAS) {
      const ps = partesComida(c, day).filter((p) => !fijos[c].has(p.ranura));
      const platos = ps.map((p) => (p.principal ? `*${p.nombre}*` : p.nombre)).join(' · ');
      lineas.push(`${EMOJI_COMIDA[c]} ${nombreComida(c, day)}: ${platos || nombreSeleccion(c, day).join(' · ')}`);
      for (const x of cambiosComida(day, d, hogar, c, nombres)) lineas.push(`   ↪ _${x.texto}_`);
    }
  }
  return lineas.join('\n');
}

export function textoMenuPorciones({ dias, hogar, diasElegidos = DIAS, modo = 'cocido', etiquetaSemana }) {
  const nombres = hogar.map(nombrePersona);
  const varias = hogar.length > 1;
  const todos = hogar.map((_, i) => i);
  const conCreatina = todos.filter((i) => hogar[i].suplementos);
  const conExcl = todos.filter((i) => hogar[i].excluye?.length);
  const lineas = [
    '*MENÚ Y PORCIONES*',
    etiquetaSemana,
    '',
    // Para quien cocina no sirven las calorías: del hogar, solo lo que alguien no come.
    ...(conExcl.length ? ['🚫 *Lo que no comen*', ...conExcl.map((i) => `• ${nombres[i]}: ${hogar[i].excluye.map((e) => EXCLUSION_NOMBRE[e].toLowerCase()).join(', ')}`)] : []),
    conCreatina.length ? `💊 Creatina: 3 g al día (${conCreatina.length === hogar.length ? (varias ? 'todos' : nombres[0]) : listaNombres(conCreatina.map((i) => nombres[i]))})` : null,
    conExcl.length || conCreatina.length ? '' : null,
    modo === 'crudo'
      ? '_Lo que se cocina va en peso crudo, para preparar (arroz, pasta y legumbres en seco; carnes crudas)._'
      : varias ? '_Cada plato va en peso cocido, listo para servir; «Para preparar» va en crudo._' : '_Lo que se cocina va en peso cocido, listo para servir._',
  ].filter((x) => x !== null);
  for (const d of DIAS.filter((x) => diasElegidos.includes(x))) {
    const day = dias[d];
    const esc = escalasEnvase(day, d, hogar);
    lineas.push('', '━━━━━━━━━━━━', `*${DIA_NOMBRE[d].toUpperCase()}*`, '━━━━━━━━━━━━');
    for (const c of COMIDAS) {
      lineas.push('', `${EMOJI_COMIDA[c]} *${nombreComida(c, day)}*`, `_${nombreSeleccion(c, day).join(' · ')}_`);
      for (const x of cambiosComida(day, d, hogar, c, nombres)) lineas.push(`↪ _${x.texto}_`);
      const enCasaI = todos.filter((i) => enCasa(hogar[i], d, c));
      const fueraI = todos.filter((i) => !enCasa(hogar[i], d, c));
      if (!enCasaI.length) { lineas.push(varias ? 'Todos comen fuera.' : 'Come fuera.'); continue; }
      // Cantidad de cada alimento por persona (solo las que comen en casa).
      const cant = new Map(); // food → Map(i → texto)
      const cocinar = new Map(); // todo junto, para preparar de una vez: food → porciones de todos
      for (const i of enCasaI) {
        for (const x of porcionesComida(c, day, d, hogar[i], esc[c] ?? null)) {
          if (!cocinar.has(x.food)) cocinar.set(x.food, []);
          cocinar.get(x.food).push(x);
          if (FOOD[x.food].alCocinar && varias) continue; // el aceite solo va en el total
          if (!cant.has(x.food)) cant.set(x.food, new Map());
          cant.get(x.food).set(i, cantidadPorcion(x, modo));
        }
      }
      const item = (f, t) => `• ${nombreCorto(FOOD[f])}: ${t}`;
      const comunes = [...cant.entries()].filter(([, m]) => m.size === enCasaI.length && new Set(m.values()).size === 1);
      const idsComunes = new Set(comunes.map(([f]) => f));
      const propios = [...cant.entries()].filter(([f]) => !idsComunes.has(f));
      if (enCasaI.length === 1 || !varias) {
        if (varias) lineas.push(`*${nombres[enCasaI[0]]}:*`);
        for (const [f, m] of cant) lineas.push(item(f, m.get(enCasaI[0])));
      } else {
        if (comunes.length) {
          lineas.push(propios.length ? '*Igual para todos:*' : '*Para cada uno:*');
          for (const [f, m] of comunes) lineas.push(item(f, [...m.values()][0]));
        }
        const clave = (i) => JSON.stringify(propios.map(([f, m]) => [f, m.get(i) ?? null]));
        for (const [, grupo] of agrupar(enCasaI, clave)) {
          const suyos = propios.filter(([, m]) => m.has(grupo[0]));
          if (!suyos.length) continue;
          lineas.push(`*${listaNombres(grupo.map((i) => nombres[i]))}:*`);
          for (const [f, m] of suyos) lineas.push(item(f, m.get(grupo[0])));
        }
      }
      // Con varias personas en casa, el total para preparar de una vez (como «Para cocinar» en Porciones),
      // bajo su propio título: el aceite ya no queda pegado al último grupo.
      if (varias && enCasaI.length > 1) {
        lineas.push(`*Para preparar, todo junto (${enCasaI.length}):*`);
        for (const [f, xs] of cocinar) {
          // Lo que no comen todos dice para quién es, como en Porciones.
          const quienes = enCasaI.filter((i) => cant.get(f)?.has(i));
          const para = !FOOD[f].alCocinar && quienes.length && quienes.length < enCasaI.length
            ? (quienes.length <= enCasaI.length / 2 ? ` (para ${listaNombres(quienes.map((i) => nombres[i]))})`
              : ` (todos menos ${listaNombres(enCasaI.filter((i) => !quienes.includes(i)).map((i) => nombres[i]))})`)
            : '';
          lineas.push(`• ${nombreCorto(FOOD[f])}${para}: ${cantidadTotal(FOOD[f], xs, 'crudo')}${FOOD[f].forma === 'cocido' && xs.every((x) => x.q.g !== undefined) ? ' en crudo' : ''}`);
        }
      } else for (const [f, xs] of cocinar) if (FOOD[f].alCocinar && varias) lineas.push(item(f, `${cantidadTotal(FOOD[f], xs, modo)} para cocinar`));
      if (fueraI.length) lineas.push(`_${listaNombres(fueraI.map((i) => nombres[i]))}: come${fueraI.length > 1 ? 'n' : ''} fuera._`);
    }
    // Lo que hay que dejar listo hoy para mañana (remojar, descongelar), como en la tarjeta del día.
    const manana = DIAS[DIAS.indexOf(d) + 1];
    const prep = manana && dias[manana] ? textoVispera(vispera(dias[manana], manana, hogar)) : [];
    if (prep.length) lineas.push('', `🌙 *Para mañana (${DIA_NOMBRE[manana].toLowerCase()}):*`, ...prep.map((t) => `• ${t}`));
  }
  return lineas.join('\n');
}

// Enlace que abre WhatsApp (app o web) con el texto listo para elegir el chat.
export const enlaceWhatsApp = (texto) => `https://wa.me/?text=${encodeURIComponent(texto)}`;

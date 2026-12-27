// Preparación de la semana en un día de cocina (§15): qué cocinar, picar o dejar listo el domingo,
// cuánto (en peso de compra: seco, crudo) y dónde guardarlo. Función pura sobre el menú de la semana.
// Regla de conservación: lo cocido dura 3–4 días en la nevera → lunes a miércoles en la nevera;
// jueves a sábado al congelador; el domingo (día de cocina) se come fresco.

import { DIAS, COMIDAS } from './menu.js';
import { FOOD } from '../data/foods.js';
import { ITEM } from '../data/purchase.js';
import { porcionesComida } from './portions.js';
import { escalasEnvase } from './envases.js';

export const NEVERA = ['lun', 'mar', 'mie'];
export const CONGELADOR = ['jue', 'vie', 'sab'];
export const FRESCO = ['dom'];

// tipo: lote (se cocina el domingo y se reparte entre nevera y congelador) · picado (se deja picado
// o lavado en crudo; dura `dura` días) · pulpa (fruta licuada cruda, en cubeteras al congelador) ·
// mezcla (polvo seco de la cena, en un frasco por persona) · momento (se hace el mismo día) ·
// entera (fruta que se come tal cual) · nada (no se prepara).
// remojo: se deja en remojo la noche anterior al día de cocina.
const T = {
  // Legumbres y cereales
  lentejas: { tipo: 'lote', grupo: 'cereales', seco: true, remojo: 'de 2–4 h (opcional: caen más livianas)', como: 'Bota el agua del remojo; 8–10 min en olla a presión con una pizca de comino. Bien cocidas se digieren mejor.' },
  frijoles: { tipo: 'lote', grupo: 'cereales', seco: true, remojo: '12–24 h, cambiando el agua una o dos veces', como: 'Bota el agua del remojo y enjuaga; 25–30 min en olla a presión, retirando la espuma, con comino o laurel. Bien blandos producen menos gases.' },
  garbanzos: { tipo: 'lote', grupo: 'cereales', seco: true, remojo: '12–24 h con 1 cucharadita de bicarbonato por litro', como: 'Bota el agua del remojo y enjuaga; 20–25 min en olla a presión, retirando la espuma, con comino. Si caen pesados, pélalos frotándolos entre las manos o hazlos en puré (hummus).' },
  arveja: { tipo: 'momento', como: 'Congelada: 5–8 min en agua hirviendo (bien cocida) o en puré, justo antes de servir.' },
  arroz_blanco: { tipo: 'lote', grupo: 'cereales', seco: true, como: 'Arrocera u olla (~20 min). Extiéndelo en una bandeja para que se enfríe rápido antes de guardarlo.' },
  arroz_integral: { tipo: 'lote', grupo: 'cereales', seco: true, como: 'Instant Pot: 22 min y 10 de reposo. Enfríalo extendido en una bandeja.' },
  quinua: { tipo: 'lote', grupo: 'cereales', seco: true, como: 'Enjuágala; Instant Pot: 1 min y 10 de reposo.' },
  pasta_integral: { tipo: 'momento', como: '10 min en agua hirviendo el mismo día (recalentada se ablanda).' },
  papa: { tipo: 'lote', grupo: 'cereales', como: 'Instant Pot: 8 min, o en cubos en la airfryer (200 °C, 20 min).' },
  yuca: { tipo: 'lote', grupo: 'cereales', como: 'Instant Pot: 10 min. Congela muy bien en trozos.' },
  mazorca: { tipo: 'lote', grupo: 'cereales', como: 'Instant Pot: 5 min. Desgrana y guarda.' },
  platano: { tipo: 'momento', como: 'Maduro en la airfryer (200 °C, 12–15 min) el mismo día.' },
  // Proteínas
  pechuga: { tipo: 'lote', grupo: 'proteinas', como: 'Airfryer (180 °C, ~18 min) o Instant Pot (10 min); desmechada se recalienta mejor.' },
  pernil: { tipo: 'lote', grupo: 'proteinas', como: 'Airfryer (190 °C, ~25 min).' },
  cerdo: { tipo: 'lote', grupo: 'proteinas', como: 'Airfryer (190 °C, ~15 min) o en la sartén eléctrica; también en fajitas.' },
  res: { tipo: 'lote', grupo: 'proteinas', como: 'Instant Pot: 25–30 min para desmechar, o en la sartén eléctrica.' },
  trucha: { tipo: 'momento', como: 'Airfryer el mismo día (190 °C, 10–12 min); el pescado recalentado queda mal.' },
  tilapia: { tipo: 'momento', como: 'Airfryer el mismo día, incluso directo del congelador (190 °C, 12–14 min).' },
  salmon: { tipo: 'momento', como: 'Airfryer el mismo día (190 °C, 10–12 min).' },
  huevos: { tipo: 'huevos', grupo: 'proteinas', como: 'Duros en la Instant Pot (sobre la rejilla: 5 min de presión, 5 de reposo y 5 en agua fría): sin pelar duran 7 días. O en tortilla con las verduras del desayuno en la sartén eléctrica con tapa (3–4 días en la nevera).' },
  sardinas: { tipo: 'nada' }, atun: { tipo: 'nada' }, queso_campesino: { tipo: 'nada' },
  // Verduras
  repollo: { tipo: 'verdura', como: 'Siempre cocido (crudo es lo que más gases produce): pícalo con el procesador, blanquéalo 3 min en agua hirviendo y bota esa agua; luego guísalo 15–20 min (o 4 min en la Instant Pot) con tomate, cebolla y comino, hinojo o jengibre, que ayudan a la digestión. Guisado dura 3–4 días en la nevera y congela bien. Si aún cae pesado, pide menos porción en el menú o cámbialo por otra verdura.' },
  calabacin: { tipo: 'verdura', como: 'En crema: cocido con poca agua (Instant Pot 3 min) y licuado; congela muy bien. Con cáscara aporta más fibra; pelado es más suave.' },
  ahuyama: { tipo: 'verdura', como: 'En crema: Instant Pot 6 min y licuada; es de las verduras más fáciles de digerir.' },
  brocoli: { tipo: 'verdura', como: 'Bien cocido o en crema (Instant Pot 3 min y licuado); como el repollo, puede producir gases si queda crudo o al dente.' },
  zanahoria: { tipo: 'verdura', como: 'Cocida al vapor (Instant Pot 3 min) o en crema; cocida se digiere mejor que rallada cruda.' },
  habichuela: { tipo: 'verdura', como: 'Despuntada y cocida al vapor (Instant Pot 2 min), o en crema.' },
  espinaca: { tipo: 'verdura', como: 'Salteada 2–3 min o en crema con otras verduras; cocida reduce mucho su volumen y congela bien en porciones.' },
  acelga: { tipo: 'verdura', como: 'Picada y salteada o guisada 5 min (el tallo, 3 min más); congela bien en porciones.' },
  lechuga: { tipo: 'picado', dura: 5, como: 'Es lo único que va crudo: lavada y bien seca, con papel absorbente, dura ~5 días. Si la ensalada cae pesada, cámbiala en el menú por «Verduras cocidas».' },
  pepino: { tipo: 'momento', como: 'Pelado y sin semillas es más fácil de digerir; se pica el mismo día.' },
  tomate: { tipo: 'momento', como: 'Pelado y sin semillas, o en salsa cocida; se pica el mismo día.' },
  tomate_salsa: { tipo: 'lote', grupo: 'verduras', como: 'Salsa de tomate en olla: dura 5 días en la nevera y congela bien.' },
  pimenton: { tipo: 'verdura', como: 'Asado en la airfryer (200 °C, 12 min) y pelado, o en crema; crudo es pesado para muchos.' },
  cebollin: { tipo: 'verdura', como: 'Sofrito con el guiso o la crema; cocido cae más liviano que crudo.' },
  puerro: { tipo: 'verdura', como: 'Sofrito o en crema (el puerro da buen sabor a las cremas de verduras).' },
  champinon: { tipo: 'momento', como: 'Se saltea el mismo día.' },
  // Frutas
  mango: { tipo: 'pulpa', como: 'En compota: en cubos, 5 min a fuego bajo con un chorrito de agua y unas gotas de sucralosa; licuada si la prefieres como salsa.' },
  guayaba: { tipo: 'pulpa', como: 'En compota: 5 min con un poco de agua, licuada y colada (sin semillas, que son lo más pesado).' },
  mora: { tipo: 'pulpa', como: 'En salsa: 5 min con un poco de agua, licuada y colada.' },
  fresa: { tipo: 'pulpa', como: 'En compota: 5 min a fuego bajo, en trozos o licuada.' },
  papaya: { tipo: 'pulpa', como: 'Madura se digiere muy bien cruda; en cubos, congelada.' },
  pina: { tipo: 'pulpa', como: 'En compota: en cubos, 5 min a fuego bajo.' },
  arandanos: { tipo: 'entera' }, banano: { tipo: 'entera', como: 'Entero, o machacado en la avena (como salsa se oscurece).' },
  naranja: { tipo: 'entera' }, mandarina: { tipo: 'entera' }, manzana: { tipo: 'entera' }, pera: { tipo: 'entera' },
  aguacate: { tipo: 'momento', como: 'Se abre el mismo día.' },
  // Cena en polvo
  avena: { tipo: 'mezcla' }, granola: { tipo: 'mezcla' }, cacao: { tipo: 'mezcla' }, linaza: { tipo: 'mezcla' }, chia: { tipo: 'mezcla' },
  ajonjoli: { tipo: 'mezcla' }, proteina_vegetal: { tipo: 'mezcla' }, bebida_proteica: { tipo: 'mezcla' }, bebida_almendras: { tipo: 'mezcla' },
};

// Preferencia del hogar: preparaciones cocidas, más fáciles de digerir (cremas, guisos, compotas);
// el repollo siempre cocido y blanqueado para reducir los gases.
export const tecnica = (item) => T[item] ?? { tipo: 'nada' };

// Uso de compra (g o ml) por ítem, día y comida, para el hogar. Misma cuenta que agregar() de la
// lista de compras (shopping.js), separada por día.
export function usoPorDia(dias, hogar) {
  const uso = {}; // item → { [dia]: { [comida]: g } }
  const sumar = (item, d, c, g) => {
    const a = (uso[item] ||= {});
    const b = (a[d] ||= {});
    b[c] = (b[c] || 0) + g;
  };
  for (const d of DIAS) {
    const esc = escalasEnvase(dias[d], d, hogar);
    for (const c of COMIDAS) {
      for (const p of hogar) {
        for (const por of porcionesComida(c, dias[d], d, p, esc[c] ?? null)) {
          const food = FOOD[por.food];
          if (food.compra.partes) {
            for (const pt of food.compra.partes) sumar(pt.item, d, c, por.g * pt.frac * (pt.factor ?? 1));
          } else sumar(food.compra.item, d, c, por.g * (food.compra.factor ?? 1));
        }
      }
    }
  }
  return uso;
}

const sumaDias = (u, dias) => dias.reduce((s, d) => s + Object.values(u[d] || {}).reduce((a, b) => a + b, 0), 0);
const diasCon = (u) => DIAS.filter((d) => u[d] && Object.values(u[d]).some((g) => g > 0));

// Mezcla seca de la cena por persona: grupos de días con la misma composición.
function mezclas(dias, hogar) {
  const out = [];
  const cuenta = { H: 0, M: 0 };
  const varios = { H: hogar.filter((p) => p.genero === 'H').length > 1, M: hogar.filter((p) => p.genero === 'M').length > 1 };
  hogar.forEach((p) => {
    cuenta[p.genero] += 1;
    const base = p.genero === 'H' ? 'Hombre' : 'Mujer';
    const nombre = p.nombre?.trim() || (varios[p.genero] ? `${base} ${cuenta[p.genero]}` : base);
    const grupos = new Map();
    for (const d of DIAS) {
      const esc = escalasEnvase(dias[d], d, hogar);
      const partes = {};
      for (const por of porcionesComida('cena', dias[d], d, p, esc.cena ?? null)) {
        const food = FOOD[por.food];
        const item = food.compra.item;
        if (food.compra.partes || tecnica(item).tipo !== 'mezcla') continue;
        partes[item] = (partes[item] || 0) + por.g * (food.compra.factor ?? 1);
      }
      const clave = Object.keys(partes).sort().join('+');
      if (!clave) continue;
      if (!grupos.has(clave)) grupos.set(clave, { dias: [], partes: {}, porDia: [] });
      const g = grupos.get(clave);
      g.dias.push(d);
      for (const [k, v] of Object.entries(partes)) g.partes[k] = (g.partes[k] || 0) + v;
      g.porDia.push(Object.values(partes).reduce((a, b) => a + b, 0));
    }
    for (const g of grupos.values()) {
      out.push({
        persona: nombre,
        genero: p.genero,
        dias: g.dias,
        partes: Object.entries(g.partes).map(([item, total]) => ({ item, nombre: ITEM[item].nombre, total })),
        porNoche: g.porDia.reduce((a, b) => a + b, 0) / g.porDia.length,
        varia: Math.max(...g.porDia) - Math.min(...g.porDia) > 3,
      });
    }
  });
  return out;
}

// Plan completo. Cada fila: { item, nombre, tipo, total, dias, como, nevera, congelador, fresco, unidades? }
export function planPreparacion(dias, hogar) {
  const uso = usoPorDia(dias, hogar);
  const filas = [];
  for (const [item, u0] of Object.entries(uso)) {
    let t = tecnica(item);
    let u = u0;
    if (t.tipo === 'mezcla') {
      // En la cena va en el frasco de la mezcla; lo del desayuno o el almuerzo, sin preparación.
      u = Object.fromEntries(Object.entries(u0).map(([d, cs]) => [d, Object.fromEntries(Object.entries(cs).filter(([c]) => c !== 'cena'))]));
      t = { tipo: 'nada' };
    }
    const total = sumaDias(u, DIAS);
    if (!ITEM[item] || total <= 0.5) continue;
    const f = {
      item, nombre: ITEM[item].nombre, tipo: t.tipo, grupo: t.grupo ?? null, seco: !!t.seco, remojo: t.remojo ?? null,
      como: t.como ?? '', dura: t.dura ?? null, total, dias: diasCon(u), liquido: !!ITEM[item].liquido,
      nevera: sumaDias(u, NEVERA), congelador: sumaDias(u, CONGELADOR), fresco: sumaDias(u, FRESCO),
    };
    if (item === 'huevos') f.unidades = Math.round(total / (FOOD.huevo?.gPorUnidad || 52));
    if (t.tipo === 'picado' && t.dura) {
      // Lo que se come después de que el picado deja de durar se pica a mitad de semana.
      const tarde = DIAS.slice(t.dura).filter((d) => d !== 'dom' && f.dias.includes(d));
      f.repicar = sumaDias(u, tarde);
      f.diasRepicar = tarde;
    }
    filas.push(f);
  }
  const orden = (a, b) => b.total - a.total;
  const de = (pred) => filas.filter(pred).sort(orden);
  return {
    remojos: de((f) => f.remojo),
    cereales: de((f) => f.tipo === 'lote' && f.grupo === 'cereales'),
    proteinas: de((f) => (f.tipo === 'lote' && f.grupo === 'proteinas') || f.tipo === 'huevos'),
    verduras: de((f) => f.tipo === 'picado' || f.tipo === 'verdura' || (f.tipo === 'lote' && f.grupo === 'verduras')),
    frutas: de((f) => f.tipo === 'pulpa' || f.tipo === 'entera'),
    momento: de((f) => f.tipo === 'momento'),
    nada: de((f) => f.tipo === 'nada'),
    mezclas: mezclas(dias, hogar),
  };
}

// «lun–mié», «mar y sáb», «lun, mié y vie».
const CORTO = { lun: 'lun', mar: 'mar', mie: 'mié', jue: 'jue', vie: 'vie', sab: 'sáb', dom: 'dom' };
export function textoDias(ds) {
  const idx = ds.map((d) => DIAS.indexOf(d)).sort((a, b) => a - b);
  const tramos = [];
  for (const i of idx) {
    const t = tramos[tramos.length - 1];
    if (t && i === t[1] + 1) t[1] = i; else tramos.push([i, i]);
  }
  const partes = tramos.flatMap(([a, b]) => (b - a >= 2 ? [`${CORTO[DIAS[a]]}–${CORTO[DIAS[b]]}`]
    : b > a ? [CORTO[DIAS[a]], CORTO[DIAS[b]]] : [CORTO[DIAS[a]]]));
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}` : partes[0] ?? '';
}

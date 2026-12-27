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
  lentejas: { tipo: 'lote', grupo: 'cereales', seco: true, como: 'Sin remojo: 8–10 min en olla a presión o Instant Pot.' },
  frijoles: { tipo: 'lote', grupo: 'cereales', seco: true, remojo: 'en agua desde la noche anterior', como: 'Remojados: 25–30 min en olla a presión.' },
  garbanzos: { tipo: 'lote', grupo: 'cereales', seco: true, remojo: '12–24 h con 1 cucharadita de bicarbonato por litro', como: 'Bota el agua del remojo y enjuaga: 20–25 min en olla a presión.' },
  arveja: { tipo: 'momento', como: 'Congelada: 3–5 min en agua hirviendo o en el microondas, justo antes de servir.' },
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
  repollo: { tipo: 'picado', dura: 6, como: 'Pícalo todo con el procesador (disco de rebanar). Crudo dura 5–7 días en bolsas cerradas: en curtido (limón o vinagre y sal), salteado 5 min o guisado.' },
  calabacin: { tipo: 'verdura', como: 'En crema (cocido con poca agua y licuado; congela muy bien) o picado en cubos para saltear o para la tortilla (crudo dura ~4 días).' },
  ahuyama: { tipo: 'verdura', como: 'En crema (Instant Pot 6 min y licuada) o en cubos asados en la airfryer (200 °C, 15 min).' },
  brocoli: { tipo: 'verdura', como: 'En arbolitos: al vapor en la Instant Pot (0 min de presión) o en crema.' },
  zanahoria: { tipo: 'picado', dura: 7, como: 'Rallada o en bastones; cruda dura una semana.' },
  habichuela: { tipo: 'picado', dura: 4, como: 'Despuntada y picada; al vapor 3 min al usarla.' },
  espinaca: { tipo: 'picado', dura: 4, como: 'Lavada y bien seca, con papel absorbente en un recipiente cerrado.' },
  acelga: { tipo: 'picado', dura: 4, como: 'Lavada, seca y picada; salteada 3 min al usarla.' },
  lechuga: { tipo: 'picado', dura: 5, como: 'Lavada y bien seca, con papel absorbente: dura ~5 días.' },
  pepino: { tipo: 'momento', como: 'Se pica el mismo día.' },
  tomate: { tipo: 'momento', como: 'Se pica el mismo día (en la nevera pierde sabor).' },
  tomate_salsa: { tipo: 'lote', grupo: 'verduras', como: 'Salsa de tomate en olla: dura 5 días en la nevera y congela bien.' },
  pimenton: { tipo: 'picado', dura: 5, como: 'En tiras; dura ~5 días.' },
  cebollin: { tipo: 'picado', dura: 5, como: 'Picado, en recipiente cerrado.' },
  puerro: { tipo: 'picado', dura: 5, como: 'Picado, en recipiente cerrado.' },
  champinon: { tipo: 'momento', como: 'Se saltea el mismo día.' },
  // Frutas
  mango: { tipo: 'pulpa', como: 'Pulpa licuada cruda (o en cubos); unas gotas de sucralosa si quieres.' },
  guayaba: { tipo: 'pulpa', como: 'Licuada cruda con un poco de agua y colada (sin semillas).' },
  mora: { tipo: 'pulpa', como: 'Licuada cruda y colada.' },
  fresa: { tipo: 'pulpa', como: 'Licuada cruda o en mitades congeladas.' },
  papaya: { tipo: 'pulpa', como: 'En cubos o licuada.' },
  pina: { tipo: 'pulpa', como: 'En cubos o licuada.' },
  arandanos: { tipo: 'entera' }, banano: { tipo: 'entera', como: 'Entero, o machacado en la avena (como salsa se oscurece).' },
  naranja: { tipo: 'entera' }, mandarina: { tipo: 'entera' }, manzana: { tipo: 'entera' }, pera: { tipo: 'entera' },
  aguacate: { tipo: 'momento', como: 'Se abre el mismo día.' },
  // Cena en polvo
  avena: { tipo: 'mezcla' }, granola: { tipo: 'mezcla' }, cacao: { tipo: 'mezcla' }, linaza: { tipo: 'mezcla' }, chia: { tipo: 'mezcla' },
  ajonjoli: { tipo: 'mezcla' }, proteina_vegetal: { tipo: 'mezcla' }, bebida_proteica: { tipo: 'mezcla' }, bebida_almendras: { tipo: 'mezcla' },
};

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

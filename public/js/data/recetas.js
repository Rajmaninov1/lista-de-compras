// Recetas del día de cocina (§15), elegidas para facilitar la digestión: todo cocido y blando,
// legumbres con remojo largo y sin el agua del remojo, verduras en crema o guisadas, repollo
// blanqueado, fruta en compota. Cada alimento del menú se asigna a una receta según el ítem de
// compra, la comida y el alimento (recetaPara).
//
// Campos: cuando ('domingo' | 'dia': se hace el mismo día) · equipo · activo / total (min por tanda)
// · tandas ('lote' una por lote, 'dia' una por día) · rinde (peso cocido ÷ peso de compra) ·
// nevera (días que dura) · congela · remojo · pasos · extras ([texto, cantidad por kg del lote,
// unidad]) · digestion.

export const EQUIPOS = {
  instant: 'Instant Pot',
  olla_presion: 'Olla a presión',
  airfryer: 'Airfryer',
  sarten: 'Sartén eléctrica',
  fogon: 'Fogón',
  mano: 'A mano',
};
// Cuántas tareas a la vez admite cada equipo del hogar.
export const CAPACIDAD = { instant: 1, olla_presion: 1, airfryer: 1, sarten: 1, fogon: 4, mano: 1 };

export const RECETAS = {
  garbanzos: {
    nombre: 'Garbanzos tiernos', cuando: 'domingo', equipo: 'olla_presion', activo: 10, total: 50, rinde: 2.2, nevera: 4, congela: true,
    remojoNoche: true,
    remojo: 'Sábado en la noche: en abundante agua (3 veces su volumen) con 1 cucharadita de bicarbonato por litro, 12–24 h.',
    pasos: [
      'Bota el agua del remojo y enjuágalos bien.',
      'Cúbrelos con agua nueva (2 cm por encima), con laurel y una pizca de comino; sin sal todavía.',
      'Olla a presión: 20–25 min desde que pita; deja salir el vapor sola. Retira la espuma.',
      'Deben deshacerse al apretarlos con la lengua. Si no, 5–10 min más. Sala al final.',
    ],
    extras: [['laurel', 1, 'hoja'], ['comino molido', 0.5, 'cucharadita']],
    digestion: 'El remojo largo y botar el agua retiran parte de los azúcares que fermentan y dan gases; bien blandos se digieren mejor. Si aún caen pesados, pélalos (frótalos entre las manos) o sírvelos en puré.',
  },
  frijoles: {
    nombre: 'Fríjoles tiernos', cuando: 'domingo', equipo: 'olla_presion', activo: 10, total: 60, rinde: 2.3, nevera: 4, congela: true,
    remojoNoche: true,
    remojo: 'Sábado en la noche: en abundante agua 12–24 h; si puedes, cámbiala una vez.',
    pasos: [
      'Bota el agua del remojo y enjuágalos.',
      'Agua nueva, laurel y comino. Olla a presión 25–30 min; deja salir el vapor sola y retira la espuma.',
      'Termina 10 min destapados con un sofrito suave (tomate y cebolla cocidos) si quieres.',
    ],
    extras: [['laurel', 1, 'hoja'], ['comino molido', 0.5, 'cucharadita']],
    digestion: 'Remojo largo, agua nueva y cocción hasta que estén muy blandos: así producen menos gases.',
  },
  lentejas: {
    nombre: 'Lentejas suaves', cuando: 'domingo', equipo: 'instant', activo: 5, total: 30, rinde: 2.3, nevera: 4, congela: true,
    remojo: 'Opcional: 2–4 h en agua el domingo temprano; caen más livianas.',
    pasos: [
      'Enjuágalas (bota el agua del remojo si las remojaste).',
      'Instant Pot con 2,5 veces su volumen de agua, comino y una zanahoria en trozos: 10 min y 10 de reposo.',
    ],
    extras: [['comino molido', 0.5, 'cucharadita']],
    digestion: 'Son de las legumbres más fáciles de digerir; bien cocidas, aún más.',
  },
  arroz_blanco: {
    nombre: 'Arroz blanco', cuando: 'domingo', equipo: 'fogon', activo: 5, total: 25, rinde: 2.8, nevera: 4, congela: true,
    pasos: [
      'Enjuágalo. 2 tazas de agua por taza de arroz, sal y unas gotas de aceite; 18–20 min a fuego bajo, tapado.',
      'Extiéndelo en una bandeja para que se enfríe en menos de 1 h antes de guardarlo.',
    ],
    digestion: 'El arroz blanco es de los cereales más suaves.',
  },
  arroz_integral: {
    nombre: 'Arroz integral', cuando: 'domingo', equipo: 'instant', activo: 5, total: 40, rinde: 2.6, nevera: 4, congela: true,
    pasos: [
      'Enjuágalo; si puedes, déjalo 1 h en agua (queda más tierno).',
      'Instant Pot: 1,25 tazas de agua por taza de arroz, 22 min y 10 de reposo.',
      'Enfríalo extendido en una bandeja antes de guardarlo.',
    ],
    digestion: 'Bien cocido y tierno se tolera mejor; el remojo corto ayuda.',
  },
  quinua: {
    nombre: 'Quinua', cuando: 'domingo', equipo: 'instant', activo: 5, total: 20, rinde: 2.7, nevera: 4, congela: true,
    pasos: ['Enjuágala muy bien (quita el amargor).', 'Instant Pot: 1,5 tazas de agua por taza, 1 min y 10 de reposo.'],
    digestion: 'Enjuagada pierde las saponinas que pueden irritar.',
  },
  tuberculos: {
    nombre: 'Papa, yuca o mazorca cocidas', cuando: 'domingo', equipo: 'instant', activo: 10, total: 25, rinde: 1, nevera: 4, congela: true,
    pasos: ['Pela y corta en trozos.', 'Instant Pot sobre la rejilla con 1 taza de agua: papa 8 min, yuca 10, mazorca 5.'],
    digestion: 'Cocidos y blandos se digieren bien; la yuca, siempre bien cocida.',
  },
  pollo: {
    nombre: 'Pollo jugoso', cuando: 'domingo', equipo: 'airfryer', activo: 10, total: 30, rinde: 0.75, nevera: 3, congela: true,
    pasos: [
      'Adoba con sal, ajo, limón y orégano (puede ser desde el sábado).',
      'Airfryer: pechuga 180 °C 16–18 min; pernil 190 °C 25 min, volteando a la mitad.',
      'Deja reposar 5 min; la pechuga desmechada se recalienta sin secarse.',
    ],
    extras: [['ajo', 2, 'dientes'], ['limón', 1, 'unidad']],
    digestion: 'Asado sin fritura y sin piel es más liviano.',
  },
  carne_guisada: {
    nombre: 'Carne guisada', cuando: 'domingo', equipo: 'instant', activo: 15, total: 50, rinde: 0.7, nevera: 3, congela: true,
    pasos: ['Sella en la Instant Pot (modo saltear) con cebolla y tomate.', 'Media taza de agua; 25–30 min y reposo natural. Desmecha.'],
    extras: [['cebolla', 0.5, 'unidad'], ['tomate', 1, 'unidad']],
    digestion: 'Cocida lento y desmechada es más fácil de masticar y digerir.',
  },
  repollo_guisado: {
    nombre: 'Repollo guisado suave', cuando: 'domingo', equipo: 'fogon', activo: 25, total: 40, rinde: 0.7, nevera: 4, congela: true,
    pasos: [
      'Pícalo fino con el procesador (disco de rebanar).',
      'Blanquéalo: 3 min en agua hirviendo y bota esa agua.',
      'Guísalo 15–20 min tapado con cebolla y tomate sofritos, comino o semillas de hinojo y un trozo de jengibre (o 4 min en la Instant Pot).',
    ],
    extras: [['cebolla', 0.5, 'unidad'], ['tomate', 1, 'unidad'], ['comino o hinojo', 0.5, 'cucharadita'], ['jengibre', 1, 'cm']],
    digestion: 'Crudo es lo que más gases produce. Blanquearlo y botar el agua, y guisarlo hasta que quede blando, lo hace más liviano; el comino, el hinojo y el jengibre ayudan a algunas personas (evidencia limitada). Si aún cae pesado, pide menos porción.',
  },
  crema: {
    nombre: 'Crema de verduras', cuando: 'domingo', equipo: 'fogon', activo: 15, total: 35, rinde: 1.1, nevera: 4, congela: true,
    pasos: [
      'Pica las verduras (pela el calabacín y el pimentón si te caen pesados).',
      'Cocínalas con media cebolla y poca agua (que apenas las cubra), 15 min, o en la Instant Pot 5 min.',
      'Licúa con el agua de cocción hasta que quede lisa; ajusta sal.',
      'Reparte en recipientes y deja enfriar destapado antes de cerrar. Se congela sin leche: añádela al servir si quieres.',
    ],
    extras: [['cebolla', 0.5, 'unidad'], ['ajo', 1, 'diente']],
    digestion: 'Cocida y licuada, la fibra se ablanda y la verdura se digiere mucho mejor que cruda.',
  },
  tortilla: {
    nombre: 'Tortilla de verduras (desayuno)', cuando: 'domingo', equipo: 'sarten', activo: 5, total: 15, tandas: 'dia', rinde: 0.85, nevera: 3, congela: true,
    pasos: [
      'Saltea las verduras y la hoja del día en la sartén eléctrica 8–10 min, hasta que estén blandas (el repollo, blanqueado antes).',
      'Bate los huevos con sal, viértelos encima, tapa y cocina a fuego bajo 10–12 min, sin voltear.',
      'Una tortilla por día. Fría, córtala en porciones: nevera hasta el miércoles y congelador para el resto (se recalienta en el microondas).',
    ],
    digestion: 'Las verduras bien cocidas dentro del huevo son más suaves que crudas al lado.',
  },
  compota: {
    nombre: 'Compota de fruta', cuando: 'domingo', equipo: 'fogon', activo: 10, total: 20, rinde: 0.9, nevera: 5, congela: true,
    pasos: [
      'Pela y corta la fruta (guayaba y mora: licúalas y cuélalas para quitar las semillas).',
      'Cocina 5 min a fuego bajo con un chorrito de agua; endulza con unas gotas de sucralosa si quieres.',
      'Congela en cubeteras: la noche anterior pasa a la nevera.',
    ],
    digestion: 'Cocida y sin semillas cae más liviana que cruda; la cocción corta conserva buena parte de la vitamina C.',
  },
  salsa_tomate: {
    nombre: 'Salsa de tomate casera', cuando: 'domingo', equipo: 'fogon', activo: 10, total: 30, rinde: 0.7, nevera: 5, congela: true,
    pasos: ['Tomate pelado (escaldado 1 min) y sin semillas, con cebolla, 20 min a fuego bajo.', 'Licúa si la quieres lisa.'],
    extras: [['cebolla', 0.5, 'unidad']],
    digestion: 'Pelado, sin semillas y cocido irrita menos que crudo.',
  },
  mezcla_cena: {
    nombre: 'Mezcla seca de la cena', cuando: 'domingo', equipo: 'mano', activo: 15, total: 15, rinde: 1, nevera: 30, congela: false,
    pasos: [
      'Muele la linaza (y la chía si la hay) en la licuadora; guárdala en la nevera.',
      'Un frasco por persona con todo lo seco de la cena (cantidades en «Mezcla de la cena»).',
      'Cada noche: pesa la porción, añade la leche y la compota.',
    ],
    digestion: 'La linaza molida se digiere y se aprovecha mejor que entera; la avena hidratada con la leche unos minutos antes cae más suave.',
  },
  // Lo que se hace el mismo día
  pescado: {
    nombre: 'Pescado en la airfryer', cuando: 'dia', equipo: 'airfryer', activo: 3, total: 14, rinde: 0.8,
    pasos: ['Sal y limón; airfryer a 190 °C: 10–12 min (12–14 min si va directo del congelador).'],
    digestion: 'Asado y sin fritura es de las proteínas más livianas.',
  },
  arveja: {
    nombre: 'Arveja tierna', cuando: 'dia', equipo: 'fogon', activo: 2, total: 8, rinde: 1,
    pasos: ['Congelada: 5–8 min en agua hirviendo, hasta que esté muy blanda; en puré si cae pesada.'],
    digestion: 'Bien cocida o en puré, con menos gases.',
  },
  ensalada: {
    nombre: 'Ensalada', cuando: 'dia', equipo: 'mano', activo: 5, total: 5, rinde: 1,
    pasos: ['Lechuga lavada y seca; pepino y tomate pelados y sin semillas.'],
    digestion: 'Es lo único crudo: si cae pesada, cámbiala en el menú por verduras cocidas.',
  },
  calentar: {
    nombre: 'Arepas y panes', cuando: 'dia', equipo: 'airfryer', activo: 1, total: 5, rinde: 1,
    pasos: ['Airfryer o sartén, 4–5 min.'],
  },
  aguacate: { nombre: 'Aguacate', cuando: 'dia', equipo: 'mano', activo: 1, total: 1, rinde: 1, pasos: ['Se abre al servir.'] },
};

const VERDURAS_COCIDAS = new Set(['calabacin', 'ahuyama', 'brocoli', 'zanahoria', 'habichuela', 'espinaca', 'acelga',
  'pimenton', 'puerro', 'cebollin', 'champinon', 'tomate', 'repollo']);
const POR_ITEM = {
  garbanzos: 'garbanzos', frijoles: 'frijoles', lentejas: 'lentejas', arroz_blanco: 'arroz_blanco', arroz_integral: 'arroz_integral',
  quinua: 'quinua', papa: 'tuberculos', yuca: 'tuberculos', mazorca: 'tuberculos', platano: 'calentar',
  pechuga: 'pollo', pernil: 'pollo', cerdo: 'carne_guisada', res: 'carne_guisada',
  trucha: 'pescado', tilapia: 'pescado', salmon: 'pescado', arveja: 'arveja', tomate_salsa: 'salsa_tomate',
  mango: 'compota', guayaba: 'compota', mora: 'compota', fresa: 'compota', pina: 'compota',
  arepa_maiz: 'calentar', tortillas: 'calentar', pan_integral: 'calentar', tostadas_integrales: 'calentar', aguacate: 'aguacate',
  avena: 'mezcla_cena', granola: 'mezcla_cena', cacao: 'mezcla_cena', linaza: 'mezcla_cena', chia: 'mezcla_cena', ajonjoli: 'mezcla_cena',
  proteina_vegetal: 'mezcla_cena', bebida_proteica: 'mezcla_cena', bebida_almendras: 'mezcla_cena',
};
const SOLO_CENA = new Set(['mezcla_cena']);

// Receta de una porción: ítem de compra, comida y alimento del menú. null = sin preparación.
export function recetaPara(item, comida, food) {
  if (food === 'ensalada') return 'ensalada';
  if (item === 'huevos') return comida === 'desayuno' ? 'tortilla' : null;
  if (VERDURAS_COCIDAS.has(item)) {
    if (comida === 'desayuno') return 'tortilla';
    return item === 'repollo' ? 'repollo_guisado' : 'crema';
  }
  const r = POR_ITEM[item] ?? null;
  if (r && SOLO_CENA.has(r) && comida !== 'cena') return null; // avena o semillas del desayuno: tal cual
  return r;
}

// Platos reales que se arman con los ingredientes de cada comida (§15). Son flexibles: cada comida
// del menú admite varios platos, según los ingredientes que lleve ese día, y tú eliges cuál hacer.
// Todos privilegian lo cocido y blando para facilitar la digestión.
//
// Cada ingrediente del menú tiene un rol (ROL). Un plato pide unos roles (requiere: todos; una lista
// interna = cualquiera de ellos) y aprovecha otros si están (usa). También puede pedir un
// ingrediente concreto por su id (calabacin, ahuyama, quinua, chia). Lo que el plato no usa se sirve
// al lado.
//
// Desayuno: si el plato tiene `domingo` (con su equipo y minutos activo/total), se adelanta el día de cocina (lote por día, nevera o
// congelador) y `servir` dice cómo terminarlo; si no, se hace al momento con `pasos`.
// `unLote`: el desayuno de todos los días se prepara de una vez (si no, una tanda por día).
// `anticipo`: lo que hay que preparar con días de anticipación (aparece en «Domingo»).
// Almuerzo y cena: `pasos` dice cómo armar el plato con lo que dejaste listo el domingo (arroz,
// legumbres, pollo, cremas, compota, mezcla de la cena) o qué cocinar al momento.

export const ROL = {
  huevos: 'huevo', avena: 'avena', granola: 'semilla',
  arroz_blanco: 'arroz', arroz_integral: 'arroz', quinua: 'arroz', pasta_integral: 'pasta',
  papa: 'tuberculo', yuca: 'tuberculo', platano: 'tuberculo', mazorca: 'tuberculo',
  arepa_maiz: 'arepa', tortillas: 'tortilla', pan_integral: 'pan', tostadas_integrales: 'pan',
  lentejas: 'lentejas', frijoles: 'frijoles', garbanzos: 'garbanzos', arveja: 'arveja',
  pechuga: 'pollo', pernil: 'pollo', cerdo: 'carne', res: 'carne',
  tilapia: 'pescado', trucha: 'pescado', salmon: 'pescado', sardinas: 'lata', atun: 'lata',
  repollo: 'repollo', espinaca: 'hoja', acelga: 'hoja', lechuga: 'cruda', pepino: 'cruda',
  calabacin: 'verdura', ahuyama: 'verdura', brocoli: 'verdura', habichuela: 'verdura', zanahoria: 'verdura',
  tomate: 'verdura', puerro: 'verdura', cebollin: 'verdura', champinon: 'verdura', pimenton: 'verdura',
  tomate_salsa: 'salsa', queso_campesino: 'queso', leche: 'leche', bebida_almendras: 'leche', yogur_griego: 'yogur',
  proteina_vegetal: 'polvo', bebida_proteica: 'polvo', cacao: 'polvo',
  guayaba: 'fruta', naranja: 'fruta', mandarina: 'fruta', papaya: 'fruta', fresa: 'fruta', mango: 'fruta', pina: 'fruta',
  mora: 'fruta', banano: 'banano', manzana: 'fruta', pera: 'fruta', arandanos: 'fruta', aguacate: 'aguacate',
  almendras: 'semilla', mani: 'semilla', semillas_girasol: 'semilla', semillas_calabaza: 'semilla', chia: 'semilla',
  linaza: 'semilla', ajonjoli: 'semilla', aceite: 'aceite',
};
const VERDURAS = ['verdura', 'hoja', 'repollo'];
const PROTEINA = ['pollo', 'carne', 'pescado', 'lata'];
const LEGUMBRE = ['lentejas', 'frijoles', 'garbanzos', 'arveja'];
const FRUTA = ['fruta', 'banano'];

export const PLATOS = [
  // ── Desayuno ──────────────────────────────────────────────────────────
  {
    id: 'crepes_avena', equipo: 'sarten', activo: 25, total: 30, comida: 'desayuno', nombre: 'Crepes de avena rellenos de verduras',
    requiere: ['huevo', 'avena'], usa: [...VERDURAS, 'queso'],
    domingo: [
      'Licúa la avena hasta que quede como harina; añade los huevos, un poco de agua y sal (masa líquida, como de crepe).',
      'En la sartén eléctrica con unas gotas de aceite, una capa fina por crepe, 1 min por lado.',
      'Relleno: las verduras del día picadas finas y salteadas hasta que estén blandas (el repollo, blanqueado 3 min antes).',
      'Guarda crepes y relleno por separado; con papel entre crepes se congelan sin pegarse.',
    ],
    servir: 'Calienta el relleno, rellena y enrolla; con queso, gratínalo 1 min en el microondas.',
    digestion: 'La avena licuada y cocida en crepe se digiere mejor que en hojuelas crudas, y el relleno va bien cocido.',
  },
  {
    id: 'okonomiyaki', equipo: 'sarten', activo: 15, total: 25, comida: 'desayuno', nombre: 'Tortitas de repollo (estilo okonomiyaki)',
    requiere: ['huevo', 'repollo'], usa: ['avena', 'verdura', 'hoja', 'queso'],
    domingo: [
      'Repollo rallado fino (procesador) y blanqueado 3 min; escúrrelo bien.',
      'Mézclalo con los huevos batidos, la avena licuada (o 2 cucharadas por huevo si no hay), la otra verdura rallada y sal.',
      'Sartén eléctrica tapada, a fuego medio: tortitas de 1 cm, 4 min por lado.',
      'Se guardan en la nevera 3 días o congeladas; se recalientan en la airfryer 4 min.',
    ],
    servir: 'Airfryer 4 min o microondas; con salsa de tomate casera si hay.',
    digestion: 'El repollo rallado, blanqueado y cocido dentro de la masa cae mucho más liviano que guisado en trozos o crudo.',
  },
  {
    id: 'revueltos_kimchi', anticipo: 'Kimchi suave para los huevos revueltos: hazlo esta semana para tenerlo listo (receta en «Platos», desayuno con kimchi). Un repollo pequeño alcanza para varias semanas.', comida: 'desayuno', nombre: 'Huevos revueltos con kimchi suave de repollo',
    requiere: ['huevo', 'repollo'], usa: ['verdura', 'hoja', 'arepa', 'tortilla', 'pan'],
    pasos: [
      'Kimchi suave (hazlo una semana antes; dura un mes en la nevera): repollo en trozos con 2 % de su peso en sal, 2 h; enjuaga y mezcla con zanahoria rallada, ajo, jengibre y cebollín (pimentón dulce en vez de ají). Aprieta en un frasco y deja 2–4 días a temperatura ambiente, luego a la nevera.',
      'Saltea la verdura del día hasta que esté blanda; añade los huevos batidos y revuelve a fuego bajo.',
      'Fuera del fuego, añade 1–2 cucharadas de kimchi por persona (calentarlo mucho le quita lo fermentado).',
    ],
    digestion: 'La fermentación predigiere parte del repollo y aporta bacterias vivas; muchas personas lo toleran mejor que el repollo cocido. Empieza con 1 cucharada: si aún da gases, usa repollo guisado.',
  },
  {
    id: 'perico_arepa', comida: 'desayuno', nombre: 'Arepa con huevos pericos',
    requiere: ['huevo', 'arepa'], usa: ['verdura', 'hoja', 'repollo', 'queso'],
    pasos: [
      'Sofríe tomate pelado y cebollín (o puerro) picados finos 5 min, hasta que se deshagan.',
      'Añade la hoja o el repollo guisado si hay, luego los huevos batidos; revuelve a fuego bajo.',
      'Arepa en la airfryer 5 min; ábrela y rellénala con el perico y el queso.',
    ],
    digestion: 'El sofrito bien cocido (tomate sin piel) irrita menos que el tomate crudo.',
  },
  {
    id: 'wrap_desayuno', comida: 'desayuno', nombre: 'Wrap de huevo y verduras',
    requiere: ['huevo', 'tortilla'], usa: [...VERDURAS, 'queso'],
    pasos: [
      'Saltea las verduras del día hasta que estén blandas (o calienta las del domingo).',
      'Añade los huevos batidos y revuelve.',
      'Calienta la tortilla 30 s por lado, rellena, enrolla y dórala en la sartén.',
    ],
    digestion: 'Verduras cocidas dentro del wrap en lugar de crudas al lado.',
  },
  {
    id: 'tostadas_huevo', comida: 'desayuno', nombre: 'Tostadas con huevo y hojas salteadas',
    requiere: ['huevo', 'pan'], usa: [...VERDURAS, 'queso'],
    pasos: [
      'Saltea la espinaca o la acelga (o la verdura del día) con unas gotas de aceite 2–3 min.',
      'Huevos pochados o revueltos suaves.',
      'Sobre el pan tostado: hojas, huevo y queso desmenuzado.',
    ],
    digestion: 'Las hojas salteadas reducen su volumen y se digieren mejor que crudas.',
  },
  {
    id: 'muffins_huevo', equipo: 'airfryer', activo: 10, total: 20, comida: 'desayuno', nombre: 'Muffins de huevo y verduras',
    requiere: ['huevo', VERDURAS], usa: ['queso', 'avena'],
    domingo: [
      'Verduras del día picadas finas y salteadas hasta que estén blandas.',
      'Bate los huevos con sal (y un poco de avena licuada si hay), mezcla con las verduras y el queso.',
      'Moldes de silicona en la airfryer, 160 °C 12–14 min.',
      'Nevera 3 días; congelados, 2 meses.',
    ],
    servir: 'Microondas 1 min o airfryer 3 min.',
    digestion: 'Las verduras van cocidas dos veces y en trozos pequeños.',
  },
  {
    id: 'tortilla_horno', equipo: 'sarten', activo: 5, total: 15, comida: 'desayuno', nombre: 'Tortilla de verduras',
    requiere: ['huevo'], usa: [...VERDURAS, 'queso'],
    domingo: [
      'Saltea las verduras del día 8–10 min, hasta que estén blandas (el repollo, blanqueado antes).',
      'Vierte los huevos batidos con sal, tapa y cocina a fuego bajo 10–12 min, sin voltear.',
      'Fría, córtala en porciones: nevera hasta el miércoles y congelador para el resto.',
    ],
    servir: 'Microondas 1 min.',
    digestion: 'Verduras bien cocidas dentro del huevo, más suaves que crudas al lado.',
  },
  {
    id: 'pancakes_banano', equipo: 'sarten', activo: 15, total: 20, comida: 'desayuno', nombre: 'Pancakes de avena y banano',
    requiere: ['huevo', 'avena', 'banano'], usa: ['semilla'],
    domingo: [
      'Licúa la avena, el banano y los huevos (sin harina ni azúcar).',
      'Sartén eléctrica: pancakes pequeños, 2 min por lado.',
      'Congélalos con papel entre ellos.',
    ],
    servir: 'Tostadora, airfryer o microondas; con las semillas molidas por encima.',
    digestion: 'Banano maduro y avena cocida: de los desayunos más suaves.',
  },

  {
    id: 'shakshuka', comida: 'desayuno', nombre: 'Huevos en salsa de tomate (shakshuka suave)',
    requiere: ['huevo', 'tomate'], usa: ['verdura', 'hoja', 'repollo', 'queso', 'arepa', 'pan', 'tortilla'],
    pasos: [
      'Sofríe cebolla y el resto de la verdura picada 5 min; añade el tomate pelado y picado con comino y pimentón dulce (sin ají).',
      'Cocina 10 min a fuego bajo hasta que sea una salsa; agrega la hoja picada al final.',
      'Haz huecos, rompe un huevo en cada uno, tapa y deja 6–8 min hasta que la clara cuaje.',
      'Sirve con la arepa, el pan o la tortilla para mojar.',
    ],
    digestion: 'El tomate pelado y bien cocido irrita menos que crudo, y el huevo cocido en la salsa queda suave.',
  },
  {
    id: 'caldo_huevo', comida: 'desayuno', nombre: 'Caldo de verduras con huevo',
    requiere: ['huevo', VERDURAS], usa: ['arepa', 'pan', 'queso'],
    pasos: [
      'Hierve 2 tazas de agua por persona con cebollín, ajo y las verduras picadas finas, 10 min.',
      'Baja el fuego y escalfa los huevos en el caldo 3–4 min.',
      'Sal y cilantro al final; la arepa o el pan al lado (o en trozos dentro, como en la changua).',
    ],
    digestion: 'Un caldo caliente con verduras blandas es de los desayunos más fáciles para el estómago.',
  },
  {
    id: 'gachas_saladas', comida: 'desayuno', nombre: 'Avena salada con huevo y verduras',
    requiere: ['huevo', 'avena'], usa: [...VERDURAS, 'queso'],
    pasos: [
      'Saltea las verduras picadas finas hasta que estén blandas.',
      'Añade la avena y 3 veces su volumen de agua con sal; cocina 5 min revolviendo, como un risotto.',
      'Encima, huevo pochado o revuelto y el queso desmenuzado.',
    ],
    digestion: 'La avena cocida en agua queda cremosa y muy suave; es la idea del congee asiático con avena.',
  },
  {
    id: 'arepas_avena', comida: 'desayuno', nombre: 'Arepas de avena y huevo', equipo: 'sarten', activo: 20, total: 25,
    requiere: ['huevo', 'avena'], usa: ['queso', 'verdura', 'hoja', 'repollo'],
    domingo: [
      'Licúa la avena hasta que quede como harina; mezcla con los huevos, sal y un poco de agua hasta tener una masa que se pueda formar (o espesa, para servir con cuchara).',
      'Añade la verdura rallada fina y el queso desmenuzado.',
      'Sartén eléctrica con unas gotas de aceite: arepas de 1 cm, 4 min por lado, tapadas.',
      'Congélalas con papel entre ellas.',
    ],
    servir: 'Airfryer 4 min o tostadora.',
    digestion: 'La avena molida y cocida se digiere mejor que en hojuelas; sin fritura.',
  },
  {
    id: 'huevos_nido', comida: 'desayuno', nombre: 'Huevos al nido de espinaca o repollo',
    requiere: ['huevo', ['hoja', 'repollo']], usa: ['verdura', 'queso', 'pan', 'arepa', 'tortilla'],
    pasos: [
      'Saltea la hoja o el repollo picado fino (blanqueado) con ajo 3–4 min, hasta que esté blando.',
      'Forma nidos en la sartén, rompe un huevo en cada uno, tapa y cocina 5–6 min a fuego bajo.',
      'El queso desmenuzado encima.',
    ],
    digestion: 'Las hojas y el repollo cocidos pierden volumen y se digieren mejor.',
  },
  {
    id: 'huevos_ahuyama', comida: 'desayuno', nombre: 'Huevos sobre puré de ahuyama',
    requiere: ['huevo', 'ahuyama'], usa: ['hoja', 'repollo', 'verdura', 'queso', 'semilla'],
    pasos: [
      'Ahuyama en cubos: microondas 6–8 min tapada (o Instant Pot 4 min); macháchala con sal y una pizca de comino.',
      'Huevos pochados o revueltos suaves encima; las semillas de calabaza tostadas por encima.',
    ],
    digestion: 'El puré de ahuyama es de las verduras más suaves para el estómago.',
  },
  {
    id: 'calabacin_relleno_huevo', comida: 'desayuno', nombre: 'Barquitos de calabacín con huevo', equipo: 'airfryer', activo: 10, total: 25,
    requiere: ['huevo', 'calabacin'], usa: ['tomate', 'verdura', 'queso', 'hoja'],
    domingo: [
      'Calabacín partido a lo largo; vacía el centro con una cuchara y pícalo.',
      'Saltea el centro picado con tomate y cebolla; rellena los barquitos.',
      'Huevo batido por encima y queso; airfryer 170 °C 14–16 min.',
    ],
    servir: 'Airfryer 4 min o microondas 1 min.',
    digestion: 'Calabacín bien cocido, sin piel dura si lo pelas a rayas.',
  },
  {
    id: 'quesadilla', comida: 'desayuno', nombre: 'Quesadilla de huevo y verduras',
    requiere: ['tortilla', ['queso', 'huevo']], usa: ['huevo', 'queso', ...VERDURAS],
    pasos: [
      'Revuelve los huevos con las verduras ya salteadas y blandas.',
      'Sobre media tortilla: el revuelto y el queso; dobla.',
      'Sartén eléctrica sin aceite, 2 min por lado hasta que el queso se derrita.',
    ],
    digestion: 'Verduras cocidas dentro y sin fritura.',
  },
  {
    id: 'sandwich_caliente', comida: 'desayuno', nombre: 'Sándwich caliente de huevo y queso',
    requiere: ['pan', 'huevo'], usa: ['queso', ...VERDURAS],
    pasos: [
      'Tortilla delgada de huevo con la verdura picada y salteada.',
      'Entre dos tajadas de pan con el queso; dóralo en la sartén tapada 2 min por lado.',
    ],
    digestion: 'Todo caliente y cocido; el queso campesino es suave.',
  },

  {
    id: 'omelette_relleno', comida: 'desayuno', nombre: 'Omelette relleno de verduras y queso',
    requiere: ['huevo', [...VERDURAS, 'queso']], usa: [...VERDURAS, 'queso', 'arepa', 'pan', 'tortilla'],
    pasos: [
      'Saltea el relleno (verduras del día picadas finas) hasta que esté blando; resérvalo.',
      'Bate los huevos con sal; sartén a fuego medio-bajo con unas gotas de aceite, vierte y mueve la sartén hasta que cuaje casi todo.',
      'Relleno y queso en una mitad, dobla y deja 1 min tapado.',
    ],
    digestion: 'Huevo cocido suave, sin dorar mucho, con verduras bien cocidas.',
  },
  {
    id: 'huevos_duros_hogao', equipo: 'instant', activo: 10, total: 25, unLote: true, comida: 'desayuno', nombre: 'Huevos cocidos con hogao y arepa',
    requiere: ['huevo', ['arepa', 'pan', 'tortilla']], usa: ['verdura', 'hoja', 'repollo', 'queso'],
    domingo: [
      'Huevos en la Instant Pot sobre la rejilla con 1 taza de agua: 5 min y 5 de reposo; pásalos a agua fría.',
      'Guárdalos con cáscara en la nevera (duran 5–7 días; no se congelan).',
      'Hogao suave: tomate pelado y cebollín, 15 min a fuego bajo; nevera 5 días.',
    ],
    servir: 'Pela los huevos, calienta el hogao y sirve sobre la arepa caliente.',
    digestion: 'El huevo cocido duro es fácil de llevar y de digerir; el hogao bien cocido no irrita.',
  },
  {
    id: 'avena_fruta_desayuno', comida: 'desayuno', nombre: 'Avena cocida con fruta y huevo al lado',
    requiere: ['avena', 'huevo'], usa: [...FRUTA, 'semilla', ...VERDURAS],
    pasos: [
      'Avena con 3 veces su volumen de agua y canela, 5 min revolviendo (o 2 min en el microondas).',
      'Encima, la fruta picada o en compota y las semillas.',
      'Al lado, los huevos revueltos o pochados con la verdura salteada.',
    ],
    digestion: 'La avena cocida y la fruta tibia son muy suaves en ayunas.',
  },

  // ── Almuerzo ──────────────────────────────────────────────────────────
  {
    id: 'arroz_pollo', comida: 'almuerzo', nombre: 'Arroz con pollo y verduras',
    requiere: ['arroz', 'pollo'], usa: ['verdura', 'arveja', 'repollo'],
    pasos: [
      'Desmecha el pollo del domingo.',
      'En la sartén, sofríe la verdura del día picada fina hasta que esté blanda; añade la arveja (si hay).',
      'Agrega el arroz cocido y el pollo, una pizca de comino y cúrcuma, y 3–4 cucharadas de agua; tapa 3 min.',
    ],
    digestion: 'Un solo plato blando y húmedo; el arroz recalentado con algo de agua queda más suave.',
  },
  {
    id: 'arroz_salteado', comida: 'almuerzo', nombre: 'Arroz salteado con repollo',
    requiere: ['arroz', 'repollo'], usa: [...PROTEINA, 'arveja', 'verdura'],
    pasos: [
      'Sartén caliente con unas gotas de aceite: el repollo guisado del domingo y la verdura, 2 min.',
      'Añade el arroz cocido frío y la proteína en trozos (o las sardinas desmenuzadas) y saltea 3–4 min.',
      'Con la arveja al final; unas gotas de salsa de soya baja en sodio si te gusta.',
    ],
    digestion: 'El repollo va doblemente cocido; el arroz blanco frío y recalentado es suave.',
  },
  {
    id: 'rollitos_repollo', equipo: 'instant', activo: 25, total: 45, comida: 'almuerzo', nombre: 'Rollitos de repollo rellenos',
    requiere: ['repollo', 'arroz', [...PROTEINA, ...LEGUMBRE]], usa: ['verdura', 'salsa'],
    domingo: [
      'Hojas grandes de repollo blanqueadas 4 min, hasta que se doblen; quítales la vena gruesa.',
      'Relleno: el arroz cocido con la proteína desmechada (o las lentejas) y la verdura picada.',
      'Enrolla, acomoda en la Instant Pot con salsa de tomate y media taza de agua: 8 min y reposo natural.',
      'Congelan muy bien en su salsa.',
    ],
    servir: 'Microondas tapado 2–3 min.',
    digestion: 'Cocción larga en salsa: el repollo queda tierno y cae mucho más liviano.',
  },
  {
    id: 'sudado_pescado', comida: 'almuerzo', nombre: 'Sudado de pescado',
    requiere: ['pescado'], usa: ['verdura', 'tuberculo', 'arroz', 'repollo', 'arveja'],
    pasos: [
      'Sofríe tomate pelado y cebolla 5 min; añade la verdura del día y media taza de agua.',
      'Pon el pescado encima, sal y limón; tapa a fuego bajo 8–10 min (12 si está congelado).',
      'Sirve con el arroz o la papa y el caldo del sudado por encima.',
    ],
    digestion: 'Cocido al vapor en su salsa, sin fritura: de las preparaciones más livianas.',
  },
  {
    id: 'pescado_arveja', comida: 'almuerzo', nombre: 'Pescado con puré de arveja',
    requiere: [['pescado', 'lata'], 'arveja'], usa: ['arroz', 'verdura', 'repollo'],
    pasos: [
      'Arveja congelada 8 min en agua hirviendo; licúala con un poco del agua, sal y aceite (puré).',
      'Pescado en la airfryer 10–12 min (o las sardinas calentadas en su salsa).',
      'Sirve sobre el puré, con el arroz y la verdura cocida.',
    ],
    digestion: 'La arveja en puré da menos gases que entera, y combina con el pescado como pediste.',
  },
  {
    id: 'garbanzos_guisados', comida: 'almuerzo', nombre: 'Garbanzos guisados con verduras',
    requiere: ['garbanzos'], usa: ['verdura', 'hoja', 'repollo', ...PROTEINA, 'arroz'],
    pasos: [
      'Sofrito de tomate y cebolla con comino y pimentón dulce, 5 min.',
      'Añade los garbanzos cocidos con un poco de su caldo y la verdura picada; 10 min a fuego bajo.',
      'Machaca una parte con el tenedor para espesar; sirve con el arroz y la proteína.',
    ],
    digestion: 'Garbanzos muy blandos y en parte machacados; si caen pesados, licúa la mitad.',
  },
  {
    id: 'legumbre_huevo_pochado', comida: 'almuerzo', nombre: 'Legumbre guisada con huevo pochado',
    requiere: [LEGUMBRE, 'huevo'], usa: ['verdura', 'hoja', 'arroz', 'arepa', 'tuberculo'],
    pasos: [
      'Calienta la legumbre cocida con su caldo, un sofrito de tomate y cebolla y la verdura picada, 8 min.',
      'Haz huecos en la olla, rompe un huevo en cada uno y tapa a fuego bajo 5–6 min, hasta que cuaje la clara.',
      'Sirve en el plato hondo con el arroz o la arepa al lado.',
    ],
    digestion: 'Huevo pochado en el guiso, sin fritura; la legumbre bien blanda.',
  },
  {
    id: 'arroz_huevo_legumbre', comida: 'almuerzo', nombre: 'Arroz amarillo con huevo, legumbre y verduras',
    requiere: ['arroz', 'huevo'], usa: [...LEGUMBRE, 'verdura', 'hoja'],
    pasos: [
      'Saltea el arroz cocido con una pizca de cúrcuma o color, la verdura picada y la legumbre cocida, 5 min.',
      'Abre un espacio en la sartén, revuelve ahí los huevos batidos y mezcla con el arroz al cuajar.',
    ],
    digestion: 'Todo cocido y en un solo plato; la cúrcuma y el comino ayudan con la legumbre.',
  },
  {
    id: 'hummus', comida: 'almuerzo', nombre: 'Hummus con arepa o tortilla',
    requiere: ['garbanzos', ['arepa', 'tortilla', 'pan']], usa: [...PROTEINA, 'verdura', 'semilla'],
    pasos: [
      'Licúa los garbanzos cocidos (pelados si puedes) con limón, ajo, aceite, comino y un poco de agua o ajonjolí.',
      'Úntalo en la arepa o la tortilla caliente con la proteína y la verdura cocida.',
    ],
    digestion: 'En puré y pelados, los garbanzos son mucho más fáciles de digerir.',
  },
  {
    id: 'lentejas_guisadas', comida: 'almuerzo', nombre: 'Lentejas guisadas',
    requiere: ['lentejas'], usa: ['verdura', 'tuberculo', ...PROTEINA, 'arroz', 'arepa'],
    pasos: [
      'Calienta las lentejas del domingo con un sofrito suave, la verdura picada y un poco de agua, 10 min.',
      'Sirve con el arroz o la arepa y la proteína.',
    ],
    digestion: 'Las lentejas son de las legumbres más livianas; si se espesan, añade agua.',
  },
  {
    id: 'frijoles_suaves', comida: 'almuerzo', nombre: 'Fríjoles con arroz',
    requiere: ['frijoles'], usa: ['arroz', ...PROTEINA, 'verdura', 'tuberculo'],
    pasos: [
      'Calienta los fríjoles del domingo con su caldo y un hogao suave (tomate y cebolla bien cocidos).',
      'Sirve con el arroz, la proteína y la verdura cocida.',
    ],
    digestion: 'Muy blandos y con su caldo. Si dan gases, empieza con media porción.',
  },
  {
    id: 'pasta_salsa', comida: 'almuerzo', nombre: 'Pasta en salsa de tomate',
    requiere: ['pasta'], usa: ['salsa', ...PROTEINA, 'verdura'],
    pasos: [
      'Pasta integral bien cocida (2 min más de lo que dice el paquete).',
      'Calienta la salsa casera con la proteína (sardinas, atún, carne o pollo desmechado) y la verdura picada.',
      'Mezcla con la pasta.',
    ],
    digestion: 'Pasta bien cocida y salsa de tomate pelado, más suave que la cruda.',
  },
  {
    id: 'fajitas', comida: 'almuerzo', nombre: 'Fajitas',
    requiere: ['tortilla', [...PROTEINA]], usa: ['verdura', 'repollo', 'aguacate', 'cruda'],
    pasos: [
      'Proteína en tiras salteada con comino y pimentón dulce.',
      'Verduras en tiras salteadas hasta que estén blandas (en lugar de crudas).',
      'Tortillas calientes; aguacate en tajadas.',
    ],
    digestion: 'Las verduras salteadas en lugar de crudas, y el aguacate como grasa suave.',
  },
  {
    id: 'papas_sudadas', comida: 'almuerzo', nombre: 'Papas sudadas con pollo o carne',
    requiere: ['tuberculo', ['pollo', 'carne']], usa: ['verdura', 'arroz', 'arveja'],
    pasos: [
      'Sofrito de tomate y cebolla; añade la papa cocida en trozos, la proteína desmechada y la verdura.',
      'Media taza de agua y 10 min tapado, hasta que la papa espese la salsa.',
    ],
    digestion: 'Plato húmedo y blando, sin fritura.',
  },
  {
    id: 'plato_completo', comida: 'almuerzo', nombre: 'Plato del día con crema de verduras',
    requiere: [], usa: ['arroz', 'tuberculo', 'arepa', ...PROTEINA, ...LEGUMBRE, ...VERDURAS],
    pasos: [
      'Calienta los componentes del domingo tapados en el microondas.',
      'La verdura, en crema o guisada; la proteína, con un poco de caldo o salsa para que no quede seca.',
    ],
    digestion: 'Todo cocido; empieza por la crema, que prepara el estómago.',
  },

  {
    id: 'sancocho', comida: 'almuerzo', nombre: 'Sancocho suave de pollo', equipo: 'instant', activo: 20, total: 45,
    requiere: ['pollo', 'tuberculo'], usa: ['verdura', 'arroz', 'aguacate'],
    domingo: [
      'Instant Pot: el pollo con agua, cebolla larga, ajo y cilantro, 15 min.',
      'Añade la papa, la yuca o la mazorca en trozos y la verdura; 5 min más y reposo natural.',
      'Congela en porciones con su caldo.',
    ],
    servir: 'Calienta hasta que hierva; el arroz y el aguacate al lado.',
    digestion: 'Caldo, tubérculos blandos y pollo cocido: un plato clásico para el estómago delicado.',
  },
  {
    id: 'arroz_atollado', comida: 'almuerzo', nombre: 'Arroz atollado',
    requiere: ['arroz', ['pollo', 'carne']], usa: ['tuberculo', 'verdura', 'arveja'],
    pasos: [
      'Hogao suave (tomate pelado y cebolla, 8 min) con comino y color.',
      'Añade el arroz cocido, la proteína desmechada, la papa cocida en cubos y la verdura.',
      'Agua o caldo hasta cubrir a medias; 8 min a fuego bajo revolviendo, hasta que quede caldoso y cremoso.',
    ],
    digestion: 'Húmedo y blando: el arroz recocido en caldo es muy fácil de digerir.',
  },
  {
    id: 'sopa_lentejas', comida: 'almuerzo', nombre: 'Sopa de lentejas con verduras',
    requiere: ['lentejas'], usa: ['verdura', 'tuberculo', 'hoja', ...PROTEINA, 'arroz', 'arepa'],
    pasos: [
      'Calienta las lentejas del domingo con el doble de agua, la verdura y la papa en cubos pequeños.',
      'Cocina 12 min; licúa la mitad si la quieres cremosa.',
      'La proteína desmechada dentro o al lado; el arroz o la arepa al lado.',
    ],
    digestion: 'En sopa y parte licuada, las lentejas son aún más livianas.',
  },
  {
    id: 'garbanzos_espinaca', comida: 'almuerzo', nombre: 'Garbanzos con espinaca',
    requiere: ['garbanzos', 'hoja'], usa: ['verdura', ...PROTEINA, 'arroz', 'arepa', 'pan'],
    pasos: [
      'Sofríe ajo y pimentón dulce con un poco de aceite (sin quemar).',
      'Añade la espinaca o la acelga picada hasta que se marchite, luego los garbanzos con un poco de su caldo.',
      'Machaca algunos para espesar; 8 min a fuego bajo.',
    ],
    digestion: 'Plato tradicional de garbanzos muy cocidos y en parte machacados, con hojas blandas.',
  },
  {
    id: 'tortitas_pescado', comida: 'almuerzo', nombre: 'Tortitas de sardina o atún al horno', equipo: 'airfryer', activo: 15, total: 30,
    requiere: ['lata', ['arroz', 'tuberculo', 'arveja']], usa: ['verdura', 'repollo', 'hoja'],
    domingo: [
      'Desmenuza el pescado de lata (sin espinas grandes) y mézclalo con arroz cocido o papa cocida machacada y la arveja en puré.',
      'Añade cebollín y la verdura rallada fina; forma tortitas.',
      'Airfryer 190 °C 12–14 min, volteándolas a la mitad. Congelan bien.',
    ],
    servir: 'Airfryer 5 min; con la verdura cocida o una crema.',
    digestion: 'Horneadas, no fritas; la sardina aporta omega-3 en una forma suave.',
  },
  {
    id: 'arroz_atun', comida: 'almuerzo', nombre: 'Arroz con atún o sardinas',
    requiere: ['arroz', 'lata'], usa: ['arveja', 'verdura', 'repollo'],
    pasos: [
      'Sofrito de tomate pelado y cebolla, 5 min; añade la verdura picada y la arveja.',
      'Agrega el arroz cocido y el pescado de lata desmenuzado (con su salsa, si es sardina); revuelve 4 min.',
    ],
    digestion: 'Un solo plato blando; la salsa de la sardina ayuda a que el arroz no quede seco.',
  },
  {
    id: 'sopa_pescado', comida: 'almuerzo', nombre: 'Sopa de pescado (viudo suave)',
    requiere: ['pescado', 'tuberculo'], usa: ['verdura', 'arroz', 'repollo'],
    pasos: [
      'Caldo con cebolla, tomate, ajo y la papa o la yuca en trozos, 12 min.',
      'Añade la verdura y luego el pescado en trozos; 6–8 min a fuego bajo.',
      'Cilantro y limón al servir; el arroz al lado.',
    ],
    digestion: 'El pescado cocido en caldo es de las proteínas más livianas.',
  },
  {
    id: 'tacos_pescado', comida: 'almuerzo', nombre: 'Tacos de pescado con repollo salteado',
    requiere: ['tortilla', ['pescado', 'lata']], usa: ['repollo', 'verdura', 'aguacate', 'cruda'],
    pasos: [
      'Pescado con comino y limón en la airfryer 10–12 min (o la lata desmenuzada y calentada).',
      'Repollo en tiras finas salteado 5 min con limón y sal hasta que esté tierno.',
      'Tortillas calientes con el pescado, el repollo y el aguacate.',
    ],
    digestion: 'El repollo salteado en lugar de crudo; el aguacate como grasa suave.',
  },
  {
    id: 'arepa_rellena', comida: 'almuerzo', nombre: 'Arepa rellena',
    requiere: ['arepa', [...PROTEINA, ...LEGUMBRE]], usa: ['verdura', 'repollo', 'aguacate', 'queso'],
    pasos: [
      'Calienta el relleno: proteína desmechada en hogao suave, o lentejas o fríjoles espesos.',
      'Arepa en la airfryer 5 min; ábrela por un lado.',
      'Rellena con la proteína o la legumbre, la verdura cocida y el aguacate.',
    ],
    digestion: 'Todo cocido; la legumbre espesa y blanda cae bien en la arepa.',
  },
  {
    id: 'calabacines_rellenos', comida: 'almuerzo', nombre: 'Calabacines rellenos', equipo: 'airfryer', activo: 20, total: 35,
    requiere: ['calabacin', [...PROTEINA, ...LEGUMBRE]], usa: ['arroz', 'verdura', 'salsa', 'queso'],
    domingo: [
      'Calabacín a lo largo, sin el centro (pícalo).',
      'Relleno: el centro picado salteado con cebolla y tomate, la proteína desmechada o la legumbre y un poco de arroz.',
      'Salsa de tomate encima; airfryer 180 °C 15–18 min. Congelan bien.',
    ],
    servir: 'Microondas tapado 2 min.',
    digestion: 'Calabacín horneado hasta quedar blando, con relleno húmedo.',
  },
  {
    id: 'lasana_calabacin', comida: 'almuerzo', nombre: 'Lasaña de calabacín', equipo: 'airfryer', activo: 25, total: 45,
    requiere: ['calabacin', ['carne', 'pollo', 'lentejas']], usa: ['salsa', 'queso', 'verdura', 'hoja'],
    domingo: [
      'Calabacín en láminas finas, asadas 2 min por lado en la sartén (suelta el agua).',
      'Relleno: la carne o el pollo desmechado (o las lentejas) en salsa de tomate con la verdura.',
      'Capas de calabacín y relleno, queso arriba; airfryer o horno 180 °C 20 min. Congela en porciones.',
    ],
    servir: 'Microondas tapado 2–3 min.',
    digestion: 'Sin pasta, con verdura blanda y salsa cocida.',
  },
  {
    id: 'pasta_crema_verduras', comida: 'almuerzo', nombre: 'Pasta con crema de verduras',
    requiere: ['pasta', ['verdura', 'hoja']], usa: [...PROTEINA, 'salsa', 'queso'],
    pasos: [
      'Licúa la verdura cocida (ahuyama, calabacín o espinaca) con un poco de su agua, ajo y sal: salsa cremosa.',
      'Pasta integral bien cocida; mézclala con la salsa y la proteína desmenuzada.',
    ],
    digestion: 'La verdura licuada en salsa es muy suave; la pasta bien cocida también.',
  },
  {
    id: 'quinua_salteada', comida: 'almuerzo', nombre: 'Quinua salteada con verduras',
    requiere: ['quinua'], usa: [...PROTEINA, 'verdura', 'hoja', 'repollo', ...LEGUMBRE],
    pasos: [
      'Saltea la verdura picada hasta que esté blanda.',
      'Añade la quinua cocida y la proteína en trozos; 4 min revolviendo, con limón al final.',
    ],
    digestion: 'Quinua bien enjuagada y cocida, con verduras blandas.',
  },
  {
    id: 'crema_arveja', comida: 'almuerzo', nombre: 'Crema de arveja con proteína',
    requiere: ['arveja'], usa: ['tuberculo', 'verdura', ...PROTEINA, 'arroz', 'arepa'],
    pasos: [
      'Cocina la arveja congelada 8 min con media cebolla y la papa (si hay) en poca agua.',
      'Licúa con el agua de cocción hasta que quede lisa; sal y una pizca de comino.',
      'La proteína desmechada encima; el arroz o la arepa al lado.',
    ],
    digestion: 'En crema, la arveja da muchos menos gases que entera.',
  },

  {
    id: 'papillote', comida: 'almuerzo', nombre: 'Pescado en papillote con verduras', equipo: 'airfryer', activo: 10, total: 25,
    requiere: ['pescado'], usa: ['verdura', 'repollo', 'hoja', 'tuberculo', 'arroz', 'garbanzos'],
    pasos: [
      'Sobre papel aluminio o de horno: la verdura en tiras finas (el repollo, blanqueado), el pescado encima, sal, limón y unas gotas de aceite.',
      'Cierra bien el paquete; airfryer 180 °C 15–18 min (20 si el pescado está congelado).',
      'Ábrelo al servir, con el arroz o la papa al lado y el jugo por encima.',
    ],
    digestion: 'Se cocina en su propio vapor: el pescado queda jugoso y las verduras muy blandas, sin fritura.',
  },
  {
    id: 'pescado_salsa_tomate', comida: 'almuerzo', nombre: 'Pescado en salsa de tomate',
    requiere: [['pescado', 'lata'], ['salsa', 'tomate']], usa: ['verdura', 'arroz', 'pasta', 'tuberculo', 'arveja'],
    pasos: [
      'Calienta la salsa de tomate casera (o tomate pelado con cebolla, 10 min) con orégano.',
      'Pon el pescado en trozos dentro; tapa 8–10 min a fuego bajo (las sardinas, 3 min).',
      'Sirve con el arroz, la pasta o la papa.',
    ],
    digestion: 'Pescado cocido en salsa, húmedo y suave.',
  },
  {
    id: 'garbanzos_pescado', comida: 'almuerzo', nombre: 'Guiso de garbanzos con pescado',
    requiere: ['garbanzos', ['pescado', 'lata']], usa: ['verdura', 'hoja', 'arroz', 'tuberculo'],
    pasos: [
      'Sofrito de tomate pelado, cebolla, ajo y pimentón dulce, 6 min.',
      'Añade los garbanzos cocidos con su caldo y la verdura; 8 min.',
      'El pescado en trozos encima, tapado 6–8 min hasta que se desmigue; el arroz al lado.',
    ],
    digestion: 'Garbanzos muy blandos en caldo y pescado al vapor del guiso; combina pescado y garbanzo como prefieres.',
  },
  {
    id: 'pasta_pollo_verduras', comida: 'almuerzo', nombre: 'Pasta con pollo o carne y verduras',
    requiere: ['pasta', ['pollo', 'carne']], usa: ['verdura', 'hoja', 'salsa', 'queso'],
    pasos: [
      'Pasta integral bien cocida; en los últimos 4 min, añade el brócoli o la habichuela al agua.',
      'Saltea el pollo desmechado con ajo y la salsa de tomate o un poco del agua de la pasta.',
      'Mezcla todo; queso rallado encima si hay.',
    ],
    digestion: 'Verduras cocidas con la pasta hasta que estén tiernas; plato húmedo.',
  },
  {
    id: 'sopa_pasta', comida: 'almuerzo', nombre: 'Sopa de pasta con pollo o carne',
    requiere: ['pasta', [...PROTEINA]], usa: ['verdura', 'tuberculo', 'hoja', 'salsa'],
    pasos: [
      'Caldo con cebolla, ajo, la zanahoria y la papa en cubos pequeños, 10 min.',
      'Añade la pasta (mejor corta) y cocínala hasta que esté muy blanda; luego la proteína desmechada y la verdura.',
    ],
    digestion: 'Una sopa caliente con pasta bien cocida es de los almuerzos más suaves.',
  },
  {
    id: 'bolonesa', comida: 'almuerzo', nombre: 'Pasta a la boloñesa suave',
    requiere: ['pasta', 'carne'], usa: ['salsa', 'verdura', 'queso'],
    domingo: [
      'Carne molida (o desmechada fina) sellada con cebolla y zanahoria rallada.',
      'Salsa de tomate casera y media taza de agua; 20 min a fuego bajo (o Instant Pot 10 min). Congela en porciones.',
    ],
    servir: 'Calienta la salsa y mézclala con la pasta recién cocida.',
    digestion: 'Carne cocida lento en salsa, con verduras ralladas que casi desaparecen.',
  },
  {
    id: 'wrap_pollo', comida: 'almuerzo', nombre: 'Wrap caliente de pollo o atún',
    requiere: ['tortilla', [...PROTEINA]], usa: ['verdura', 'repollo', 'hoja', 'aguacate', 'cruda', 'queso'],
    pasos: [
      'La proteína desmechada (o el atún escurrido) con un poco de aguacate machacado y limón.',
      'Las verduras de la ensalada en tiras, salteadas 3–4 min (la lechuga, solo 30 s, hasta que se marchite).',
      'Rellena la tortilla, enróllala y dórala en la sartén por todos lados.',
    ],
    digestion: 'Las verduras de la ensalada, salteadas en vez de crudas, y el aguacate en lugar de salsas pesadas.',
  },
  {
    id: 'enchiladas', comida: 'almuerzo', nombre: 'Enchiladas suaves al horno', equipo: 'airfryer', activo: 20, total: 35,
    requiere: ['tortilla', [...PROTEINA, ...LEGUMBRE]], usa: ['salsa', 'tomate', 'verdura', 'queso', 'aguacate'],
    domingo: [
      'Relleno: la proteína desmechada o la legumbre con verdura salteada.',
      'Enrolla en las tortillas, acomódalas en un molde y cúbrelas con salsa de tomate casera (sin ají) y queso.',
      'Airfryer u horno 180 °C 12–15 min. Congelan en porciones.',
    ],
    servir: 'Microondas tapado 2 min; aguacate encima.',
    digestion: 'Tortillas ablandadas en salsa cocida, sin picante.',
  },
  {
    id: 'cazuela_frijoles', comida: 'almuerzo', nombre: 'Cazuela de fríjoles con cerdo',
    requiere: ['frijoles', ['carne', 'pollo']], usa: ['arroz', 'verdura', 'tuberculo', 'aguacate'],
    pasos: [
      'Licúa una taza de los fríjoles con su caldo y vuelve a mezclarla con el resto (quedan cremosos).',
      'Añade la carne desmechada y un hogao suave; 10 min a fuego bajo.',
      'Sirve con el arroz, el aguacate y la verdura cocida.',
    ],
    digestion: 'Parte licuada, los fríjoles caen más livianos; el cerdo magro desmechado, suave.',
  },
  {
    id: 'carne_salsa', comida: 'almuerzo', nombre: 'Carne o cerdo guisado en salsa',
    requiere: ['carne'], usa: ['arroz', 'tuberculo', 'verdura', 'frijoles', 'lentejas', 'arveja'],
    pasos: [
      'Calienta la carne guisada del domingo con un hogao suave y un poco de agua.',
      'Añade la verdura en trozos y la papa; 10 min tapado hasta que la salsa espese.',
    ],
    digestion: 'Carne cocida lento, en salsa y desmechada: más fácil de masticar y digerir.',
  },
  {
    id: 'sudado_sardinas_papa', comida: 'almuerzo', nombre: 'Sudado de sardinas con papa',
    requiere: ['lata', 'tuberculo'], usa: ['verdura', 'arroz', 'arveja', 'repollo'],
    pasos: [
      'Sofrito de tomate y cebolla; añade la papa cocida en trozos y la verdura, con media taza de agua, 8 min.',
      'Las sardinas con su salsa encima; tapa 3 min a fuego bajo.',
    ],
    digestion: 'Las sardinas en salsa, calientes y sin fritura; la papa blanda espesa el sudado.',
  },
  {
    id: 'salmon_papas', comida: 'almuerzo', nombre: 'Pescado al horno con papas y verduras', equipo: 'airfryer', activo: 10, total: 30,
    requiere: ['pescado', 'tuberculo'], usa: ['verdura', 'hoja', 'arroz'],
    pasos: [
      'La papa cocida en cascos con un poco de aceite y sal: airfryer 190 °C 10 min.',
      'Añade el pescado con limón y eneldo o perejil, y la verdura cocida al vapor; 10–12 min más.',
    ],
    digestion: 'Horneado sin fritura; la papa ya cocida antes queda blanda por dentro.',
  },
  {
    id: 'bowl_pescado_arroz', comida: 'almuerzo', nombre: 'Bowl tibio de arroz con pescado',
    requiere: ['arroz', ['pescado', 'lata']], usa: ['repollo', 'verdura', 'hoja', 'garbanzos', 'arveja', 'aguacate', 'cruda'],
    pasos: [
      'Base de arroz caliente; encima, el pescado asado o la lata desmenuzada.',
      'Las verduras salteadas o el repollo guisado; la ensalada, salteada 1 min si te cae pesada.',
      'Unas gotas de limón y aceite, o aguacate.',
    ],
    digestion: 'Componentes cocidos y tibios en lugar de un bowl de verduras crudas.',
  },

  // ── Cena (tazón lácteo con proteína: sin verdura) ──────────────────────────────────────────────────────────────
  {
    id: 'avena_cocida', comida: 'cena', nombre: 'Avena cocida con fruta',
    requiere: ['avena', 'leche'], usa: ['polvo', ...FRUTA, 'semilla'],
    pasos: [
      'La mezcla seca con la leche: microondas 2 min, revolviendo a la mitad (o 5 min en olla).',
      'Deja enfriar 1 min y añade la proteína en polvo (si hierve, se apelmaza).',
      'Encima, la fruta en compota o en trozos y las semillas.',
    ],
    digestion: 'La avena cocida se digiere mejor que cruda; caliente, además, sienta bien en la noche.',
  },
  {
    id: 'avena_nevera', comida: 'cena', nombre: 'Avena de nevera (overnight)',
    requiere: ['avena', ['leche', 'yogur']], usa: ['polvo', ...FRUTA, 'semilla'],
    pasos: [
      'La noche anterior: la mezcla seca con la leche o el yogur en un frasco; a la nevera.',
      'Al servir: la fruta o la compota encima.',
    ],
    digestion: 'Remojada 8 h, la avena se ablanda y se digiere mejor; la linaza o la chía forman un gel suave.',
  },
  {
    id: 'colada', comida: 'cena', nombre: 'Colada de avena (batido)',
    requiere: ['avena', 'leche', FRUTA], usa: ['polvo', 'semilla'],
    pasos: [
      'Cocina la avena con la mitad de la leche 3 min y deja entibiar.',
      'Licúa con el resto de la leche, la fruta, la proteína en polvo y las semillas.',
    ],
    digestion: 'Licuada y cocida, es de las formas más fáciles de digerir la avena.',
  },
  {
    id: 'bowl_yogur', comida: 'cena', nombre: 'Bowl de yogur con fruta y granola',
    requiere: ['yogur'], usa: ['avena', 'polvo', ...FRUTA, 'semilla'],
    pasos: ['Yogur con la proteína en polvo mezclada; encima la fruta (o la compota), la avena tostada y las semillas.'],
    digestion: 'El yogur aporta bacterias vivas y suele tolerarse mejor que la leche.',
  },
  {
    id: 'mazorca_cena', comida: 'cena', nombre: 'Mazorca con queso o yogur y batido',
    requiere: ['tuberculo'], usa: ['yogur', 'leche', 'polvo', ...FRUTA],
    pasos: ['Mazorca cocida (Instant Pot 5 min) con un poco de sal; al lado, el batido de proteína con la fruta.'],
    digestion: 'Bien cocida y masticada con calma; el grano de maíz entero puede pasar sin digerirse.',
  },

  {
    id: 'pancakes_proteicos', comida: 'cena', nombre: 'Pancakes proteicos de avena (sin huevo)',
    requiere: ['avena', 'polvo'], usa: ['banano', 'leche', 'semilla', 'fruta', 'yogur'],
    pasos: [
      'Licúa la mezcla seca con el banano (o un poco de leche) hasta tener una masa espesa; reposa 5 min (la linaza la liga).',
      'Sartén antiadherente a fuego bajo: pancakes pequeños, 2–3 min por lado.',
      'Encima, la compota o la fruta y el yogur si hay; el resto de la leche para beber.',
    ],
    digestion: 'La avena licuada y cocida; la proteína cocida a fuego bajo no se apelmaza.',
  },
  {
    id: 'avena_horneada', comida: 'cena', nombre: 'Avena horneada en taza',
    requiere: ['avena', ['leche', 'yogur']], usa: ['polvo', ...FRUTA, 'semilla'],
    pasos: [
      'Mezcla la mezcla seca con la leche hasta tener una pasta espesa; añade banano machacado o fruta picada.',
      'En una taza o un molde: microondas 2–3 min, o airfryer 170 °C 10 min.',
      'Queda como un pastel húmedo; encima la compota o el yogur.',
    ],
    digestion: 'Cocida y blanda; caliente, sienta bien en la noche.',
  },
  {
    id: 'pudin_chia', comida: 'cena', nombre: 'Pudín de chía y avena',
    requiere: ['chia', ['leche', 'yogur']], usa: ['avena', 'polvo', ...FRUTA, 'semilla'],
    pasos: [
      'La noche anterior: la mezcla seca (con la chía) y la leche en un frasco; revuelve a los 10 min para que no se formen grumos.',
      'Al servir: la fruta o la compota encima.',
    ],
    digestion: 'La chía hidratada forma un gel suave; sin hidratar, puede caer pesada.',
  },
  {
    id: 'galletas_avena', comida: 'cena', nombre: 'Galletas suaves de avena y banano',
    requiere: ['avena', 'banano'], usa: ['polvo', 'semilla', 'leche', 'yogur'],
    domingo: [
      'Machaca el banano maduro y mézclalo con la avena, la proteína en polvo y la linaza molida.',
      'Galletas gruesas en la airfryer, 170 °C 10–12 min.',
    ],
    servir: 'Con la leche o el yogur.',
    digestion: 'Avena cocida y banano maduro, sin harina ni azúcar.',
  },
  {
    id: 'fruta_asada_yogur', comida: 'cena', nombre: 'Fruta asada con yogur y avena tostada',
    requiere: [FRUTA, 'yogur'], usa: ['avena', 'polvo', 'semilla'],
    pasos: [
      'Fruta en trozos en la airfryer 180 °C 8 min (banano, mango, piña o guayaba), con canela.',
      'Avena tostada 3 min en la sartén seca.',
      'Yogur con la proteína en polvo; encima la fruta tibia y la avena.',
    ],
    digestion: 'La fruta asada se digiere mejor que cruda; el yogur aporta bacterias vivas.',
  },

  {
    id: 'crema_mazorca', comida: 'cena', nombre: 'Crema de mazorca',
    requiere: ['mazorca', ['leche', 'yogur']], usa: ['polvo', ...FRUTA, 'semilla'],
    pasos: [
      'Desgrana la mazorca cocida y licúala con la leche y una pizca de sal hasta que quede lisa.',
      'Caliéntala 5 min revolviendo; cuélala si la quieres más suave.',
      'La proteína en polvo en un batido aparte con la fruta (o fuera del fuego, en la crema tibia).',
    ],
    digestion: 'El maíz licuado y colado se digiere mucho mejor que el grano entero.',
  },
  {
    id: 'natilla_avena', comida: 'cena', nombre: 'Pudín caliente de avena y cacao',
    requiere: ['avena', 'leche'], usa: ['polvo', 'banano', 'fruta', 'semilla'],
    pasos: [
      'Licúa la mezcla seca con la leche.',
      'Cocina a fuego bajo revolviendo 4–5 min hasta que espese como una natilla (o 2 min en el microondas, revolviendo cada 30 s).',
      'Con canela; la fruta o la compota encima. Tibio o frío.',
    ],
    digestion: 'Licuada y cocida, la avena queda tan suave como una crema.',
  },
  {
    id: 'batido_proteina', comida: 'cena', nombre: 'Batido de proteína con fruta',
    requiere: [['leche', 'yogur'], 'polvo'], usa: [...FRUTA, 'semilla', 'avena', 'tuberculo'],
    pasos: [
      'Licúa la leche (o el yogur con un poco de agua) con la proteína en polvo, la fruta y las semillas.',
      'Si hay avena en la mezcla, remójala 10 min en la leche antes de licuar, o cocínala 2 min: queda más suave.',
      'La mazorca, si la hay, al lado.',
    ],
    digestion: 'Licuado y sin verduras: liviano para la noche. Bébelo despacio.',
  },
  {
    id: 'arepa_chocolo', comida: 'cena', nombre: 'Arepa de chócolo suave con batido',
    requiere: ['mazorca'], usa: ['leche', 'yogur', 'polvo', ...FRUTA, 'semilla'],
    pasos: [
      'Desgrana la mazorca cocida y licúala con un chorrito de leche y una pizca de sal hasta tener una masa espesa.',
      'Sartén antiadherente a fuego bajo: arepas delgadas, 3–4 min por lado, tapadas.',
      'Al lado, el batido de proteína con la fruta.',
    ],
    digestion: 'El maíz licuado y cocido se digiere mejor que el grano entero.',
  },
];

export const PLATO = Object.fromEntries(PLATOS.map((p) => [p.id, p]));

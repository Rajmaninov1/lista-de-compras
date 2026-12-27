// Platos reales que se arman con los ingredientes de cada comida (§15). Son flexibles: cada comida
// del menú admite varios platos, según los ingredientes que lleve ese día, y tú eliges cuál hacer.
// Todos privilegian lo cocido y blando para facilitar la digestión.
//
// Cada ingrediente del menú tiene un rol (ROL). Un plato pide unos roles (requiere: todos; una lista
// interna = cualquiera de ellos) y aprovecha otros si están (usa). Lo que el plato no usa se sirve
// al lado.
//
// Desayuno: si el plato tiene `domingo` (con su equipo y minutos activo/total), se adelanta el día de cocina (lote por día, nevera o
// congelador) y `servir` dice cómo terminarlo; si no, se hace al momento con `pasos`.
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

  // ── Cena ──────────────────────────────────────────────────────────────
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
    id: 'cena_repollo', comida: 'cena', nombre: 'Crema suave de repollo y la avena de la noche',
    requiere: ['repollo', 'avena'], usa: ['leche', 'polvo', ...FRUTA, 'semilla', 'verdura'],
    pasos: [
      'Calienta el repollo guisado con un poco de agua y licúalo: crema suave (con papa si hay).',
      'Después, la avena cocida o de nevera con la fruta.',
    ],
    digestion: 'Licuado, el repollo cae mucho más liviano en la noche; si aún da gases, cámbialo por otra verdura.',
  },
  {
    id: 'mazorca_cena', comida: 'cena', nombre: 'Mazorca con queso o yogur y batido',
    requiere: ['tuberculo'], usa: ['yogur', 'leche', 'polvo', ...FRUTA, 'verdura'],
    pasos: ['Mazorca cocida (Instant Pot 5 min) con un poco de sal; al lado, el batido de proteína con la fruta.'],
    digestion: 'Bien cocida y masticada con calma; el grano de maíz entero puede pasar sin digerirse.',
  },
];

export const PLATO = Object.fromEntries(PLATOS.map((p) => [p.id, p]));

// Ítems de compra (§8, anexo A). Unidades de compra: g, ml o unidades.
// modo: 'paquete' | 'unidad' | 'peso' | 'largo'
// pres: presentación estándar { cantidad, nombre, plural } (paquete y largo)
// presentaciones: varios tamaños a la venta; la lista elige la combinación con menos desperdicio
//   (core/combos.js). Tamaños de tiendas locales (Éxito, D1), dic-2026.
// venta: cómo se vende en tienda cuando es por peso o por unidad (se añade al texto de la lista)
// comestible: el peso por unidad es la parte que se come (texto: «pelada», «sin cáscara»…); la lista lo aclara.
// unUso: envase que se consume entero al abrirlo (latas): la porción del hogar se ajusta a latas
//   enteras por comida (core/envases.js) y la lista cuenta latas por comida.

export const CATEGORIAS = [
  { id: 'frutas', nombre: 'Frutas' },
  { id: 'verduras', nombre: 'Verduras y hojas' },
  { id: 'huevos_lacteos', nombre: 'Huevos y lácteos' },
  { id: 'carnes', nombre: 'Carnes y pescados' },
  { id: 'granos', nombre: 'Granos, cereales y panes' },
  { id: 'legumbres', nombre: 'Legumbres' },
  { id: 'frutos_secos', nombre: 'Frutos secos y semillas' },
  { id: 'aceites', nombre: 'Aceites' },
  { id: 'polvos', nombre: 'Polvos y suplementos' },
];

const P = (cantidad, nombre, plural) => ({ cantidad, nombre, plural });
const PS = (tipo, tipos, unidad, ...cantidades) => cantidades.map((c) => P(c, `${tipo} de ${fmt(c, unidad)}`, `${tipos} de ${fmt(c, unidad)}`));
const fmt = (c, u) => (c >= 1000 ? `${String(c / 1000).replace('.', ',')} ${u === 'ml' ? 'L' : 'kg'}` : `${c} ${u}`);

export const ITEMS = [
  // Frutas
  { id: 'guayaba', nombre: 'Guayaba', cat: 'frutas', modo: 'unidad' },
  { id: 'naranja', nombre: 'Naranja', cat: 'frutas', modo: 'unidad', comestible: 'pelada' },
  { id: 'mandarina', nombre: 'Mandarina', cat: 'frutas', modo: 'unidad', comestible: 'pelada' },
  { id: 'papaya', nombre: 'Papaya', cat: 'frutas', modo: 'peso' },
  { id: 'fresa', nombre: 'Fresa', cat: 'frutas', modo: 'paquete', presentaciones: PS('caja', 'cajas', 'g', 500, 250), perecedero: true, venta: 'también congelada' },
  { id: 'mango', nombre: 'Mango', cat: 'frutas', modo: 'unidad', comestible: 'sin cáscara ni semilla' },
  { id: 'pina', nombre: 'Piña', cat: 'frutas', modo: 'peso' },
  { id: 'mora', nombre: 'Mora (congelada)', cat: 'frutas', modo: 'paquete', presentaciones: PS('bolsa', 'bolsas', 'g', 500) },
  { id: 'banano', nombre: 'Banano', cat: 'frutas', modo: 'unidad', comestible: 'sin cáscara' },
  { id: 'manzana', nombre: 'Manzana', cat: 'frutas', modo: 'unidad' },
  { id: 'pera', nombre: 'Pera', cat: 'frutas', modo: 'unidad' },
  { id: 'arandanos', nombre: 'Arándanos', cat: 'frutas', modo: 'peso', perecedero: true },
  { id: 'aguacate', nombre: 'Aguacate', cat: 'frutas', modo: 'unidad', comestible: 'sin cáscara ni semilla' },
  // Verduras y hojas
  { id: 'tomate', nombre: 'Tomate', cat: 'verduras', modo: 'peso' },
  { id: 'calabacin', nombre: 'Calabacín', cat: 'verduras', modo: 'paquete', presentaciones: PS('bandeja', 'bandejas', 'g', 500) },
  { id: 'cebollin', nombre: 'Cebollín', cat: 'verduras', modo: 'peso' },
  { id: 'puerro', nombre: 'Puerro', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad' },
  { id: 'champinon', nombre: 'Champiñón', cat: 'verduras', modo: 'paquete', presentaciones: PS('bandeja', 'bandejas', 'g', 500, 250), perecedero: true },
  { id: 'pimenton', nombre: 'Pimentón', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad' },
  { id: 'brocoli', nombre: 'Brócoli', cat: 'verduras', modo: 'peso', venta: 'por peso' },
  { id: 'espinaca', nombre: 'Espinaca', cat: 'verduras', modo: 'paquete', presentaciones: PS('bolsa', 'bolsas', 'g', 300, 200), perecedero: true },
  { id: 'acelga', nombre: 'Acelga', cat: 'verduras', modo: 'paquete', presentaciones: PS('paquete', 'paquetes', 'g', 500), perecedero: true },
  { id: 'repollo', nombre: 'Repollo', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad' },
  { id: 'papa', nombre: 'Papa', cat: 'verduras', modo: 'peso' },
  { id: 'lechuga', nombre: 'Lechuga', cat: 'verduras', modo: 'peso', perecedero: true, venta: 'Batavia por unidad o por peso' },
  { id: 'pepino', nombre: 'Pepino (cohombro)', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad' },
  { id: 'zanahoria', nombre: 'Zanahoria', cat: 'verduras', modo: 'peso' },
  { id: 'platano', nombre: 'Plátano maduro', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad' },
  { id: 'yuca', nombre: 'Yuca', cat: 'verduras', modo: 'peso' },
  { id: 'mazorca', nombre: 'Mazorca', cat: 'verduras', modo: 'peso', venta: 'se vende por unidad (con tusa)' },
  { id: 'ahuyama', nombre: 'Ahuyama', cat: 'verduras', modo: 'peso', venta: 'por trozo o por peso' },
  { id: 'habichuela', nombre: 'Habichuela', cat: 'verduras', modo: 'paquete', presentaciones: PS('bolsa', 'bolsas', 'g', 700, 250) },
  { id: 'tomate_salsa', nombre: 'Tomate maduro para salsa', cat: 'verduras', modo: 'peso', venta: 'tomate fresco: la salsa se hace en casa con solo tomate (no ketchup ni salsa de bote)' },
  // Huevos y lácteos
  { id: 'huevos', nombre: 'Huevos', cat: 'huevos_lacteos', modo: 'unidad', equivalencia: { cada: 30, nombre: 'cubeta', plural: 'cubetas' }, paquetes: [30, 12] },
  { id: 'queso_campesino', nombre: 'Queso campesino', cat: 'huevos_lacteos', modo: 'paquete', presentaciones: PS('bloque', 'bloques', 'g', 450, 350, 250) },
  { id: 'leche', nombre: 'Leche semidescremada deslactosada', cat: 'huevos_lacteos', modo: 'paquete', liquido: true, presentaciones: PS('bolsa', 'bolsas', 'ml', 900) },
  { id: 'yogur_griego', nombre: 'Yogur griego natural', cat: 'huevos_lacteos', modo: 'paquete', presentaciones: PS('envase', 'envases', 'g', 850, 330) },
  // Carnes y pescados
  { id: 'pechuga', nombre: 'Pechuga de pollo', cat: 'carnes', modo: 'peso', venta: 'por peso o en bandejas de 500–600 g' },
  { id: 'pernil', nombre: 'Pernil de pollo (con hueso)', cat: 'carnes', modo: 'peso', venta: 'bandejas de ~1 kg o por unidad' },
  { id: 'sardinas', nombre: 'Sardinas en salsa de tomate', cat: 'carnes', modo: 'paquete', presentaciones: PS('lata', 'latas', 'g', 280, 200, 80), unUso: true },
  { id: 'atun', nombre: 'Atún en agua', cat: 'carnes', modo: 'paquete', presentaciones: PS('lata', 'latas', 'g', 156, 104), unUso: true, venta: 'peso escurrido' },
  { id: 'salmon', nombre: 'Salmón en cubos', cat: 'carnes', modo: 'paquete', pres: P(300, 'bolsa de 300 g', 'bolsas de 300 g') },
  { id: 'tilapia', nombre: 'Tilapia', cat: 'carnes', modo: 'peso' },
  { id: 'trucha', nombre: 'Trucha arcoíris', cat: 'carnes', modo: 'peso', venta: 'fresca en bandejas de ~450 g o 1 kg; congelada 700–800 g' },
  { id: 'cerdo', nombre: 'Lomo de cerdo', cat: 'carnes', modo: 'peso', venta: 'bandejas de ~500 g' },
  { id: 'res', nombre: 'Res magra (posta o bola)', cat: 'carnes', modo: 'peso', venta: 'bandejas de ~500 g o 1 kg' },
  // Granos, cereales y panes
  { id: 'pan_integral', nombre: 'Pan tajado integral', cat: 'granos', modo: 'paquete', pres: P(570, 'bolsa de ~570 g', 'bolsas de ~570 g') },
  { id: 'arepa_maiz', nombre: 'Arepas de maíz blanco', cat: 'granos', modo: 'unidad' },
  { id: 'arepa_amarilla', nombre: 'Arepas de maíz amarillo artesanales', cat: 'granos', modo: 'unidad' },
  { id: 'tostadas_integrales', nombre: 'Tostadas integrales', cat: 'granos', modo: 'paquete', pres: P(250, 'paquete de 250 g', 'paquetes de 250 g') },
  { id: 'tortillas', nombre: 'Tortillas de trigo integral', cat: 'granos', modo: 'unidad' },
  { id: 'avena', nombre: 'Avena en hojuelas', cat: 'granos', modo: 'paquete', pres: P(500, 'paquete de 500 g', 'paquetes de 500 g') },
  { id: 'hojuelas_maiz', nombre: 'Hojuelas de maíz (no azucaradas)', cat: 'granos', modo: 'paquete', pres: P(500, 'caja de 500 g', 'cajas de 500 g') },
  { id: 'granola', nombre: 'Granola', cat: 'granos', modo: 'paquete', pres: P(1000, 'bolsa de 1 kg', 'bolsas de 1 kg') },
  { id: 'arroz_integral', nombre: 'Arroz integral (seco)', cat: 'granos', modo: 'largo', pres: P(1000, 'paquete de 1 kg', 'paquetes de 1 kg') },
  { id: 'arroz_blanco', nombre: 'Arroz blanco (seco)', cat: 'granos', modo: 'largo', pres: P(1000, 'paquete de 1 kg', 'paquetes de 1 kg') },
  { id: 'pasta_integral', nombre: 'Pasta integral (seca)', cat: 'granos', modo: 'peso' },
  { id: 'quinua', nombre: 'Quinua (seca)', cat: 'granos', modo: 'peso' },
  // Legumbres
  { id: 'lentejas', nombre: 'Lentejas (secas)', cat: 'legumbres', modo: 'peso' },
  { id: 'frijoles', nombre: 'Fríjoles (secos)', cat: 'legumbres', modo: 'peso' },
  { id: 'garbanzos', nombre: 'Garbanzos (secos)', cat: 'legumbres', modo: 'peso', venta: 'remójalos 12–24 h con 1 cucharadita de bicarbonato por litro, bota el agua, enjuaga y 20–25 min en olla a presión' },
  { id: 'arveja', nombre: 'Arveja verde congelada', cat: 'legumbres', modo: 'peso', venta: 'bolsa congelada; 3–5 min en agua hirviendo' },
  // Frutos secos y semillas
  { id: 'almendras', nombre: 'Almendras sin sal', cat: 'frutos_secos', modo: 'peso' },
  { id: 'mani', nombre: 'Maní sin sal', cat: 'frutos_secos', modo: 'peso' },
  { id: 'semillas_girasol', nombre: 'Semillas de girasol', cat: 'frutos_secos', modo: 'peso' },
  { id: 'semillas_calabaza', nombre: 'Semillas de calabaza', cat: 'frutos_secos', modo: 'peso' },
  { id: 'chia', nombre: 'Chía', cat: 'frutos_secos', modo: 'peso' },
  { id: 'linaza', nombre: 'Linaza molida', cat: 'frutos_secos', modo: 'peso' },
  { id: 'ajonjoli', nombre: 'Ajonjolí', cat: 'frutos_secos', modo: 'peso' },
  // Aceites
  { id: 'aceite', nombre: 'Aceite de girasol', cat: 'aceites', modo: 'peso', liquido: true },
  // Polvos y suplementos
  { id: 'proteina_vegetal', nombre: 'Proteína vegetal en polvo', cat: 'polvos', modo: 'paquete', pres: P(250, 'bolsa de 250 g', 'bolsas de 250 g') },
  { id: 'bebida_almendras', nombre: 'Bebida de almendras en polvo', cat: 'polvos', modo: 'paquete', pres: P(200, 'paquete de 200 g', 'paquetes de 200 g') },
  { id: 'bebida_proteica', nombre: 'Bebida proteica en polvo (suero, coco y colágeno)', cat: 'polvos', modo: 'paquete',
    presentaciones: PS('bolsa', 'bolsas', 'g', 510) },
  { id: 'cacao', nombre: 'Cacao en polvo sin azúcar', cat: 'polvos', modo: 'peso' },
  { id: 'creatina', nombre: 'Creatina', cat: 'polvos', modo: 'largo', pres: P(300, 'frasco de 300 g', 'frascos de 300 g') },
];

// ── Productos de referencia ─────────────────────────────────────────────
// El producto concreto que compró el hogar (dic-2026) donde importa la marca o la presentación: los
// polvos y cereales de marca (sus nutrientes salen de su etiqueta, data/foods-base.js) y los que se
// anotaron con marca. precio: el que pagó el hogar (texto). url: la página del producto que dio el hogar o, si
// no la hay, la búsqueda de la marca en la tienda en línea (Éxito, Mercado Libre).
const exito = (q) => `https://www.exito.com/s?q=${encodeURIComponent(q)}`;
const meli = (q) => `https://listado.mercadolibre.com.co/${q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
export const PRODUCTOS = {
  proteina_vegetal: { marca: 'Toning', detalle: 'proteína vegetal de soya en polvo, bolsa de 250 g; chocolate o vainilla, la que prefieras', tienda: 'Dollarcity', precio: '$8.000', url: exito('proteina toning vegetal soya'), etiquetaUrl: 'Buscar Toning en Éxito' },
  bebida_almendras: { marca: 'Toning', detalle: 'Forza Almendras original, bebida de almendras en polvo, 200 g', tienda: 'Dollarcity', precio: '$12.700',
    url: 'https://toning.com.co/bebidas-de-almendras/forza-almendras-original-200gr', etiquetaUrl: 'Ver en Toning' },
  bebida_proteica: { marca: 'ZOI', detalle: 'colágeno marino hidrolizado con proteína de suero, fortificado; 510 g (≈ 17 porciones de 30 g), vainilla o coco', tienda: 'D1', precio: '$17.950',
    url: 'https://www.d1.com.co/colageno-hodrolizado-marino-zoi-510-g-12009813/p', etiquetaUrl: 'Ver en D1' },
  granola: { marca: 'Toning', detalle: 'granola, bolsa de 1 kg', precio: '$21.000', url: 'https://toning.com.co/granolas/granola-precio-especial2012-11-16-20-48-00', etiquetaUrl: 'Ver en Toning' },
  creatina: { marca: 'Vitanas', detalle: 'Creatine Time, creatina monohidratada en polvo, frasco de 300 g (300 porciones de 1 g; la dosis de la app es 3 g al día)', precio: '$150.000', url: 'https://vitanas.com.co/producto/creatine-time/', etiquetaUrl: 'Ver en Vitanas' },
  hojuelas_maiz: { marca: "Kellogg's Corn Flakes", detalle: 'original, no azucaradas (no las escarchadas); caja de 500 g', tienda: 'Éxito', precio: '$20.000', url: exito('corn flakes kelloggs') },
  sardinas: { marca: 'Carlo Forte', detalle: 'conserva de pescado en salsa de tomate, lata de 400 g (280 g escurridos)', tienda: 'D1', precio: '$6.990' },
  trucha: { marca: 'Captain Bay', detalle: 'trucha congelada, 800 g', tienda: 'D1', precio: '$23.900' },
  queso_campesino: { marca: 'Latti', detalle: 'bloque de 350 g', tienda: 'D1', precio: '$9.490' },
  leche: { detalle: 'deslactosada semidescremada, bolsa de 900 ml', tienda: 'Éxito', precio: '$3.250' },
  huevos: { marca: 'SMN', detalle: 'tipo A, cubeta de 30', tienda: 'Éxito', precio: '$15.490' },
  arepa_maiz: { marca: 'Masmaí', detalle: 'arepa blanca, 5 unidades (500 g)', tienda: 'D1', precio: '$1.990' },
  arroz_integral: { marca: 'Diana', detalle: 'paquete de 1 kg', tienda: 'D1', precio: '$4.500' },
  avena: { marca: 'Ekono', detalle: 'avena en hojuelas, 500 g', tienda: 'Éxito', precio: '$2.350', url: exito('avena ekono') },
  pasta_integral: { marca: 'Doria', detalle: 'pasta integral, 500 g', tienda: 'Éxito', precio: '$6.930', url: exito('pasta doria integral') },
  tortillas: { marca: 'Natri', detalle: 'tortillas integrales, 8 unidades', tienda: 'D1', precio: '$4.050' },
  tostadas_integrales: { marca: 'Guadalupe', detalle: 'tostadas integrales, 280 g', tienda: 'Éxito', precio: '$8.480', url: exito('tostadas guadalupe integrales') },
  lentejas: { marca: 'Frescampo', detalle: 'paquete de 500 g', tienda: 'Éxito', precio: '$1.590', url: exito('lenteja frescampo') },
  frijoles: { marca: 'El Estío', detalle: 'fríjol rojo, 500 g', tienda: 'D1', precio: '$2.990' },
  almendras: { detalle: 'sin sal, bolsa de 1 kg', tienda: 'Mercado Libre', precio: '$60.000', url: meli('almendras sin sal 1 kg') },
  mani: { detalle: 'sin sal, bolsa de 1 kg', tienda: 'Mercado Libre', precio: '$20.500', url: meli('mani sin sal 1 kg') },
  semillas_girasol: { detalle: 'peladas, bolsa de 1 kg', tienda: 'Mercado Libre', precio: '$21.500', url: meli('semillas de girasol peladas 1 kg') },
  chia: { marca: 'Speciaria', detalle: '150 g', tienda: 'D1', precio: '$5.800' },
  ajonjoli: { marca: 'Speciaria', detalle: '150 g', tienda: 'D1', precio: '$5.800' },
  linaza: { detalle: 'linaza molida, 250 g', tienda: 'Éxito', precio: '$7.040', url: exito('linaza molida') },
  aceite: { marca: 'Frescampo', detalle: 'aceite de girasol, 2 L', tienda: 'Éxito', precio: '$16.990', url: exito('aceite girasol frescampo') },
};

export const ITEM = Object.freeze(Object.fromEntries(ITEMS.map((i) => [i.id, i])));

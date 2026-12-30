// Ítems de compra (§8, anexo A). Unidades de compra: g, ml o unidades.
// modo: 'paquete' | 'unidad' | 'peso' | 'largo'
// pres: presentación estándar { cantidad, nombre, plural } (paquete y largo)
// presentaciones: varios tamaños a la venta; la lista elige la combinación con menos desperdicio
//   (core/combos.js). Tamaños de tiendas locales (Éxito, D1), dic-2026.
// venta: cómo se vende en tienda cuando es por peso o por unidad (se añade al texto de la lista)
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
  { id: 'naranja', nombre: 'Naranja', cat: 'frutas', modo: 'unidad' },
  { id: 'mandarina', nombre: 'Mandarina', cat: 'frutas', modo: 'unidad' },
  { id: 'papaya', nombre: 'Papaya', cat: 'frutas', modo: 'peso' },
  { id: 'fresa', nombre: 'Fresa', cat: 'frutas', modo: 'paquete', presentaciones: PS('caja', 'cajas', 'g', 500, 250), perecedero: true, venta: 'también congelada' },
  { id: 'mango', nombre: 'Mango', cat: 'frutas', modo: 'unidad' },
  { id: 'pina', nombre: 'Piña', cat: 'frutas', modo: 'peso' },
  { id: 'mora', nombre: 'Mora (congelada)', cat: 'frutas', modo: 'paquete', presentaciones: PS('bolsa', 'bolsas', 'g', 500) },
  { id: 'banano', nombre: 'Banano', cat: 'frutas', modo: 'unidad' },
  { id: 'manzana', nombre: 'Manzana', cat: 'frutas', modo: 'unidad' },
  { id: 'pera', nombre: 'Pera', cat: 'frutas', modo: 'unidad' },
  { id: 'arandanos', nombre: 'Arándanos', cat: 'frutas', modo: 'peso', perecedero: true },
  { id: 'aguacate', nombre: 'Aguacate', cat: 'frutas', modo: 'unidad' },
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
  { id: 'proteina_vegetal', nombre: 'Proteína vegetal en polvo', venta: 'chocolate o vainilla, la que prefieras', cat: 'polvos', modo: 'paquete', pres: P(250, 'bolsa de 250 g', 'bolsas de 250 g') },
  { id: 'bebida_almendras', nombre: 'Bebida de almendras en polvo', cat: 'polvos', modo: 'paquete', pres: P(200, 'paquete de 200 g', 'paquetes de 200 g') },
  { id: 'bebida_proteica', nombre: 'Bebida proteica en polvo (suero, coco y colágeno)', cat: 'polvos', modo: 'paquete',
    presentaciones: PS('bolsa', 'bolsas', 'g', 510), venta: '≈ 17 porciones de 30 g' },
  { id: 'cacao', nombre: 'Cacao en polvo sin azúcar', cat: 'polvos', modo: 'peso' },
  { id: 'vitamina_c', nombre: 'Vitamina C en polvo', cat: 'polvos', modo: 'largo', pres: P(100, 'frasco de 100 g', 'frascos de 100 g') },
  { id: 'creatina', nombre: 'Creatina', cat: 'polvos', modo: 'largo', pres: P(300, 'frasco de 300 g', 'frascos de 300 g') },
];

export const ITEM = Object.freeze(Object.fromEntries(ITEMS.map((i) => [i.id, i])));

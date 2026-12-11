// Ítems de compra (§8, anexo A). Unidades de compra: g, ml o unidades.
// modo: 'paquete' | 'unidad' | 'peso' | 'largo'
// pres: presentación estándar { cantidad, nombre, plural } (paquete y largo)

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

export const ITEMS = [
  // Frutas
  { id: 'guayaba', nombre: 'Guayaba', cat: 'frutas', modo: 'unidad' },
  { id: 'naranja', nombre: 'Naranja', cat: 'frutas', modo: 'unidad' },
  { id: 'mandarina', nombre: 'Mandarina', cat: 'frutas', modo: 'unidad' },
  { id: 'papaya', nombre: 'Papaya', cat: 'frutas', modo: 'peso' },
  { id: 'fresa', nombre: 'Fresa', cat: 'frutas', modo: 'peso', perecedero: true },
  { id: 'kiwi', nombre: 'Kiwi', cat: 'frutas', modo: 'unidad' },
  { id: 'mango', nombre: 'Mango', cat: 'frutas', modo: 'unidad' },
  { id: 'pina', nombre: 'Piña', cat: 'frutas', modo: 'peso' },
  { id: 'maracuya', nombre: 'Maracuyá', cat: 'frutas', modo: 'unidad' },
  { id: 'mora', nombre: 'Mora', cat: 'frutas', modo: 'peso', perecedero: true },
  { id: 'banano', nombre: 'Banano', cat: 'frutas', modo: 'unidad' },
  { id: 'manzana', nombre: 'Manzana', cat: 'frutas', modo: 'unidad' },
  { id: 'pera', nombre: 'Pera', cat: 'frutas', modo: 'unidad' },
  { id: 'arandanos', nombre: 'Arándanos', cat: 'frutas', modo: 'peso', perecedero: true },
  { id: 'aguacate', nombre: 'Aguacate', cat: 'frutas', modo: 'unidad' },
  // Verduras y hojas
  { id: 'tomate', nombre: 'Tomate', cat: 'verduras', modo: 'peso' },
  { id: 'calabacin', nombre: 'Calabacín', cat: 'verduras', modo: 'peso' },
  { id: 'cebollin', nombre: 'Cebollín', cat: 'verduras', modo: 'peso' },
  { id: 'puerro', nombre: 'Puerro', cat: 'verduras', modo: 'peso' },
  { id: 'champinon', nombre: 'Champiñón', cat: 'verduras', modo: 'peso', perecedero: true },
  { id: 'pimenton', nombre: 'Pimentón', cat: 'verduras', modo: 'peso' },
  { id: 'brocoli', nombre: 'Brócoli', cat: 'verduras', modo: 'peso' },
  { id: 'espinaca', nombre: 'Espinaca', cat: 'verduras', modo: 'paquete', pres: P(200, 'paquete de 200 g', 'paquetes de 200 g'), perecedero: true },
  { id: 'acelga', nombre: 'Acelga', cat: 'verduras', modo: 'peso', perecedero: true },
  { id: 'kale', nombre: 'Kale', cat: 'verduras', modo: 'peso', perecedero: true },
  { id: 'rugula', nombre: 'Rúgula', cat: 'verduras', modo: 'peso', perecedero: true },
  { id: 'papa', nombre: 'Papa', cat: 'verduras', modo: 'peso' },
  { id: 'verduras_cocinar', nombre: 'Verduras para cocinar (zanahoria, brócoli, habichuela)', cat: 'verduras', modo: 'peso' },
  { id: 'verduras_ensalada', nombre: 'Verduras para ensalada (lechuga, pepino, tomate, zanahoria)', cat: 'verduras', modo: 'peso', perecedero: true },
  { id: 'tomate_salsa', nombre: 'Tomate para salsa', cat: 'verduras', modo: 'peso' },
  // Huevos y lácteos
  { id: 'huevos', nombre: 'Huevos', cat: 'huevos_lacteos', modo: 'unidad', equivalencia: { cada: 30, nombre: 'cubeta', plural: 'cubetas' } },
  { id: 'queso_campesino', nombre: 'Queso campesino', cat: 'huevos_lacteos', modo: 'peso' },
  { id: 'tofu', nombre: 'Tofu firme', cat: 'huevos_lacteos', modo: 'peso' },
  { id: 'leche', nombre: 'Leche semidescremada deslactosada', cat: 'huevos_lacteos', modo: 'peso', liquido: true },
  { id: 'yogur_griego', nombre: 'Yogur griego natural', cat: 'huevos_lacteos', modo: 'peso' },
  { id: 'kefir', nombre: 'Kéfir natural', cat: 'huevos_lacteos', modo: 'peso', liquido: true },
  { id: 'bebida_soya', nombre: 'Bebida de soya sin azúcar', cat: 'huevos_lacteos', modo: 'peso', liquido: true },
  { id: 'queso_cottage', nombre: 'Queso cottage', cat: 'huevos_lacteos', modo: 'peso' },
  // Carnes y pescados
  { id: 'pechuga', nombre: 'Pechuga de pollo', cat: 'carnes', modo: 'peso' },
  { id: 'pernil', nombre: 'Pernil de pollo (con hueso)', cat: 'carnes', modo: 'peso' },
  { id: 'sardinas', nombre: 'Sardinas en salsa de tomate', cat: 'carnes', modo: 'paquete', pres: P(280, 'lata de 280 g', 'latas de 280 g') },
  { id: 'atun', nombre: 'Atún en agua sin sal', cat: 'carnes', modo: 'paquete', pres: P(104, 'paquete de 104 g', 'paquetes de 104 g') },
  { id: 'salmon', nombre: 'Salmón en cubos', cat: 'carnes', modo: 'paquete', pres: P(300, 'bolsa de 300 g', 'bolsas de 300 g') },
  { id: 'tilapia', nombre: 'Tilapia', cat: 'carnes', modo: 'peso' },
  { id: 'cerdo', nombre: 'Lomo de cerdo', cat: 'carnes', modo: 'peso' },
  { id: 'res', nombre: 'Res magra (posta o bola)', cat: 'carnes', modo: 'peso' },
  // Granos, cereales y panes
  { id: 'pan_integral', nombre: 'Pan tajado integral', cat: 'granos', modo: 'paquete', pres: P(500, 'bolsa de ~500 g', 'bolsas de ~500 g') },
  { id: 'pan_centeno', nombre: 'Pan de centeno', cat: 'granos', modo: 'paquete', pres: P(500, 'bolsa de ~500 g', 'bolsas de ~500 g') },
  { id: 'arepa', nombre: 'Arepas de maíz blanco', cat: 'granos', modo: 'unidad' },
  { id: 'tostadas_integrales', nombre: 'Tostadas integrales', cat: 'granos', modo: 'paquete', pres: P(250, 'paquete de 250 g', 'paquetes de 250 g') },
  { id: 'tortillas', nombre: 'Tortillas de trigo integral', cat: 'granos', modo: 'unidad' },
  { id: 'avena', nombre: 'Avena en hojuelas', cat: 'granos', modo: 'paquete', pres: P(500, 'paquete de 500 g', 'paquetes de 500 g') },
  { id: 'granola', nombre: 'Granola', cat: 'granos', modo: 'paquete', pres: P(500, 'paquete de 500 g', 'paquetes de 500 g') },
  { id: 'quinua_inflada', nombre: 'Quinua inflada', cat: 'granos', modo: 'paquete', pres: P(250, 'paquete de 250 g', 'paquetes de 250 g') },
  { id: 'salvado', nombre: 'Salvado de trigo', cat: 'granos', modo: 'paquete', pres: P(250, 'paquete de 250 g', 'paquetes de 250 g') },
  { id: 'arroz_integral', nombre: 'Arroz integral (seco)', cat: 'granos', modo: 'largo', pres: P(1000, 'paquete de 1 kg', 'paquetes de 1 kg') },
  { id: 'arroz_blanco', nombre: 'Arroz blanco (seco)', cat: 'granos', modo: 'largo', pres: P(1000, 'paquete de 1 kg', 'paquetes de 1 kg') },
  { id: 'pasta_integral', nombre: 'Pasta integral (seca)', cat: 'granos', modo: 'peso' },
  { id: 'quinua', nombre: 'Quinua (seca)', cat: 'granos', modo: 'peso' },
  // Legumbres
  { id: 'lentejas', nombre: 'Lentejas (secas)', cat: 'legumbres', modo: 'peso' },
  { id: 'frijoles', nombre: 'Fríjoles (secos)', cat: 'legumbres', modo: 'peso' },
  { id: 'garbanzos', nombre: 'Garbanzos (secos)', cat: 'legumbres', modo: 'peso' },
  // Frutos secos y semillas
  { id: 'almendras', nombre: 'Almendras sin sal', cat: 'frutos_secos', modo: 'peso' },
  { id: 'nueces', nombre: 'Nueces', cat: 'frutos_secos', modo: 'peso' },
  { id: 'mani', nombre: 'Maní sin sal', cat: 'frutos_secos', modo: 'peso' },
  { id: 'maranon', nombre: 'Marañón sin sal', cat: 'frutos_secos', modo: 'peso' },
  { id: 'semillas_girasol', nombre: 'Semillas de girasol', cat: 'frutos_secos', modo: 'peso' },
  { id: 'semillas_calabaza', nombre: 'Semillas de calabaza', cat: 'frutos_secos', modo: 'peso' },
  { id: 'chia', nombre: 'Chía', cat: 'frutos_secos', modo: 'peso' },
  { id: 'linaza', nombre: 'Linaza molida', cat: 'frutos_secos', modo: 'peso' },
  { id: 'ajonjoli', nombre: 'Ajonjolí', cat: 'frutos_secos', modo: 'peso' },
  { id: 'mantequilla_mani', nombre: 'Mantequilla de maní sin azúcar', cat: 'frutos_secos', modo: 'peso' },
  // Aceites
  { id: 'aceite', nombre: 'Aceite de girasol', cat: 'aceites', modo: 'peso', liquido: true },
  // Polvos y suplementos
  { id: 'proteina_chocolate', nombre: 'Proteína vegetal de chocolate', cat: 'polvos', modo: 'paquete', pres: P(250, 'bolsa de 250 g', 'bolsas de 250 g') },
  { id: 'proteina_vainilla', nombre: 'Proteína vegetal de vainilla', cat: 'polvos', modo: 'paquete', pres: P(250, 'bolsa de 250 g', 'bolsas de 250 g') },
  { id: 'bebida_almendras', nombre: 'Bebida de almendras en polvo', cat: 'polvos', modo: 'paquete', pres: P(200, 'paquete de 200 g', 'paquetes de 200 g') },
  { id: 'vitamina_c', nombre: 'Vitamina C en polvo', cat: 'polvos', modo: 'largo', pres: P(100, 'frasco de 100 g', 'frascos de 100 g') },
  { id: 'creatina', nombre: 'Creatina', cat: 'polvos', modo: 'largo', pres: P(300, 'frasco de 300 g', 'frascos de 300 g') },
];

export const ITEM = Object.freeze(Object.fromEntries(ITEMS.map((i) => [i.id, i])));

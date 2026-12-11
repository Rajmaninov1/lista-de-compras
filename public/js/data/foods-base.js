// Catálogo de alimentos escrito a mano (§5.1). Sin imports: lo leen la app
// (a través de foods.js) y tools/usda-extract.mjs.
//
// fuente:
//   { fdc, desc, completar? }            registro USDA SR Legacy (desc literal de food.csv)
//   { mezcla: [{ fdc, desc, completar? }] } promedio en partes iguales
//   { etiqueta: {...}, analogoFdc, analogoDesc, analogoEscala }  producto de marca
// completar: { <nutriente>: { fdc, desc } } para nutrientes que el registro no trae.
// analogo: texto con el motivo cuando el registro USDA es un equivalente cercano.

const RAW = (fdc, desc, extra = {}) => ({ fdc, desc, ...extra });

export const FOODS = [
  // ── Verduras del desayuno ──────────────────────────────────────────────
  { id: 'tomate', nombre: 'Tomate', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'tomate' }, fuente: RAW(170457, 'Tomatoes, red, ripe, raw, year round average') },
  { id: 'calabacin', nombre: 'Calabacín', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'calabacin' }, fuente: RAW(169291, 'Squash, summer, zucchini, includes skin, raw') },
  { id: 'cebollin', nombre: 'Cebollín', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'cebollin' }, fuente: RAW(170005, 'Onions, spring or scallions (includes tops and bulb), raw') },
  { id: 'puerro', nombre: 'Puerro', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'puerro' }, fuente: RAW(169246, 'Leeks, (bulb and lower leaf-portion), raw') },
  { id: 'champinon', nombre: 'Champiñón', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'champinon' }, fuente: RAW(169251, 'Mushrooms, white, raw') },
  { id: 'pimenton', nombre: 'Pimentón', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'pimenton' }, fuente: RAW(170108, 'Peppers, sweet, red, raw') },
  { id: 'brocoli', nombre: 'Brócoli', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'brocoli' }, fuente: RAW(170379, 'Broccoli, raw') },

  // ── Hojas verdes ───────────────────────────────────────────────────────
  { id: 'espinaca', nombre: 'Espinaca', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'espinaca' }, fuente: RAW(168462, 'Spinach, raw') },
  { id: 'acelga', nombre: 'Acelga', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'acelga' }, fuente: RAW(169991, 'Chard, swiss, raw') },
  { id: 'kale', nombre: 'Kale', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'kale' }, fuente: RAW(168421, 'Kale, raw') },
  { id: 'rugula', nombre: 'Rúgula', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'rugula' }, fuente: RAW(169387, 'Arugula, raw') },

  // ── Proteínas del desayuno ─────────────────────────────────────────────
  { id: 'huevo', nombre: 'Huevo', rol: 'proteico', forma: 'crudo', gran: 0.5, gPorUnidad: 52,
    compra: { item: 'huevos' }, fuente: RAW(171287, 'Egg, whole, raw, fresh') },
  { id: 'clara', nombre: 'Clara de huevo', rol: 'proteico', forma: 'crudo', gran: 5, gPorUnidad: 33,
    compra: { item: 'huevos' }, fuente: RAW(172183, 'Egg, white, raw, fresh') },
  { id: 'queso_campesino', nombre: 'Queso campesino', rol: 'proteico', forma: 'crudo', gran: 5,
    compra: { item: 'queso_campesino' }, analogo: 'queso campesino ≈ queso fresco',
    fuente: RAW(172223, 'Cheese, fresh, queso fresco') },
  { id: 'tofu', nombre: 'Tofu firme', rol: 'proteico', forma: 'crudo', gran: 5,
    compra: { item: 'tofu' },
    fuente: RAW(172475, 'Tofu, raw, firm, prepared with calcium sulfate', {
      completar: Object.fromEntries(['vitA', 'vitE', 'vitK', 'colina'].map((n) =>
        [n, { fdc: 172448, desc: 'Tofu, firm, prepared with calcium sulfate and magnesium chloride (nigari)' }])),
    }) },

  // ── Panes y cereales ───────────────────────────────────────────────────
  { id: 'pan_integral', nombre: 'Pan tajado integral', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'pan_integral' }, fuente: RAW(172688, 'Bread, whole-wheat, commercially prepared') },
  { id: 'pan_centeno', nombre: 'Pan de centeno', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'pan_centeno' }, fuente: RAW(172684, 'Bread, rye') },
  { id: 'arepa', nombre: 'Arepa de maíz blanco', rol: 'energetico', forma: 'seco', gran: 5, gPorUnidad: 90,
    compra: { item: 'arepa' },
    fuente: RAW(168070, 'Restaurant, Latino, arepa (unleavened cornmeal bread)', {
      completar: Object.fromEntries(['vitC', 'vitD', 'folato'].map((n) =>
        [n, { fdc: 175036, desc: 'Tortillas, ready-to-bake or -fry, corn' }])),
    }) },
  { id: 'tostadas_integrales', nombre: 'Tostadas integrales', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'tostadas_integrales' },
    fuente: RAW(172689, 'Bread, whole-wheat, commercially prepared, toasted') },
  { id: 'tortilla_integral', nombre: 'Tortilla integral', rol: 'energetico', forma: 'seco', gran: 0.5, gPorUnidad: 40,
    compra: { item: 'tortillas' }, fuente: RAW(174081, 'Tortillas, ready-to-bake or -fry, whole wheat') },
  { id: 'avena', nombre: 'Avena en hojuelas', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'avena' }, fuente: RAW(173904, 'Cereals, oats, regular and quick, not fortified, dry') },
  { id: 'quinua_inflada', nombre: 'Quinua inflada', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'quinua_inflada' }, analogo: 'quinua inflada ≈ quinua cruda',
    fuente: RAW(168874, 'Quinoa, uncooked', {
      completar: { vitC: { fdc: 168917, desc: 'Quinoa, cooked' } },
    }) },
  { id: 'salvado', nombre: 'Salvado de trigo', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'salvado' }, fuente: RAW(169722, 'Wheat bran, crude') },

  // ── Frutos secos y semillas ────────────────────────────────────────────
  { id: 'almendras', nombre: 'Almendras sin sal', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'almendras' }, fuente: RAW(170567, 'Nuts, almonds') },
  { id: 'nueces', nombre: 'Nueces', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'nueces' }, fuente: RAW(170187, 'Nuts, walnuts, english') },
  { id: 'mani', nombre: 'Maní sin sal', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'mani' }, fuente: RAW(173806, 'Peanuts, all types, dry-roasted, without salt') },
  { id: 'maranon', nombre: 'Marañón sin sal', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'maranon' }, fuente: RAW(170571, 'Nuts, cashew nuts, dry roasted, without salt added') },
  { id: 'semillas_girasol', nombre: 'Semillas de girasol', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'semillas_girasol' }, fuente: RAW(170562, 'Seeds, sunflower seed kernels, dried') },
  { id: 'semillas_calabaza', nombre: 'Semillas de calabaza', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'semillas_calabaza' }, fuente: RAW(170556, 'Seeds, pumpkin and squash seed kernels, dried') },
  { id: 'chia', nombre: 'Chía', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'chia' },
    fuente: RAW(170554, 'Seeds, chia seeds, dried', {
      completar: Object.fromEntries(['vitA', 'vitD', 'vitK', 'b6', 'folato', 'colina'].map((n) =>
        [n, { fdc: 169414, desc: 'Seeds, flaxseed' }])),
    }) },
  { id: 'linaza', nombre: 'Linaza molida', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'linaza' }, fuente: RAW(169414, 'Seeds, flaxseed') },
  { id: 'ajonjoli', nombre: 'Ajonjolí', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'ajonjoli' }, fuente: RAW(170150, 'Seeds, sesame seeds, whole, dried') },
  { id: 'mantequilla_mani', nombre: 'Mantequilla de maní sin azúcar', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'mantequilla_mani' }, fuente: RAW(172470, 'Peanut butter, smooth style, without salt') },

  // ── Frutas ─────────────────────────────────────────────────────────────
  { id: 'guayaba', nombre: 'Guayaba', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 100,
    compra: { item: 'guayaba' }, fuente: RAW(173044, 'Guavas, common, raw') },
  { id: 'naranja', nombre: 'Naranja', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 150,
    compra: { item: 'naranja' }, fuente: RAW(169097, 'Oranges, raw, all commercial varieties') },
  { id: 'mandarina', nombre: 'Mandarina', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 90,
    compra: { item: 'mandarina' }, fuente: RAW(169105, 'Tangerines, (mandarin oranges), raw') },
  { id: 'papaya', nombre: 'Papaya', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'papaya' }, fuente: RAW(169926, 'Papayas, raw') },
  { id: 'fresa', nombre: 'Fresa', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'fresa' }, fuente: RAW(167762, 'Strawberries, raw') },
  { id: 'kiwi', nombre: 'Kiwi', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 75,
    compra: { item: 'kiwi' }, fuente: RAW(168153, 'Kiwifruit, green, raw') },
  { id: 'mango', nombre: 'Mango', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 200,
    compra: { item: 'mango' }, fuente: RAW(169910, 'Mangos, raw') },
  { id: 'pina', nombre: 'Piña', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'pina' }, fuente: RAW(169124, 'Pineapple, raw, all varieties') },
  { id: 'maracuya', nombre: 'Maracuyá', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 50,
    compra: { item: 'maracuya' }, fuente: RAW(169108, 'Passion-fruit, (granadilla), purple, raw') },
  { id: 'mora', nombre: 'Mora', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'mora' }, fuente: RAW(173946, 'Blackberries, raw') },
  { id: 'banano', nombre: 'Banano', rol: 'fijo', forma: 'crudo', gran: 0.5,
    tamanos: { mediano: 120, pequeno: 80 },
    compra: { item: 'banano' }, fuente: RAW(173944, 'Bananas, raw') },
  { id: 'manzana', nombre: 'Manzana', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 180,
    compra: { item: 'manzana' },
    fuente: RAW(171688, "Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)") },
  { id: 'pera', nombre: 'Pera', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 170,
    compra: { item: 'pera' }, fuente: RAW(169118, 'Pears, raw') },
  { id: 'arandanos', nombre: 'Arándanos', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'arandanos' }, fuente: RAW(171711, 'Blueberries, raw') },
  { id: 'aguacate', nombre: 'Aguacate', rol: 'energetico', forma: 'crudo', gran: 5, gPorUnidad: 150,
    compra: { item: 'aguacate' }, fuente: RAW(171705, 'Avocados, raw, all commercial varieties') },

  // ── Aceite ─────────────────────────────────────────────────────────────
  { id: 'aceite', nombre: 'Aceite de girasol', rol: 'energetico', forma: 'liquido', gran: 1,
    compra: { item: 'aceite', factor: 1 / 0.92 }, fuente: RAW(171025, 'Oil, sunflower, linoleic, (approx. 65%)') },

  // ── Lácteos y bebidas de la cena (ml ≈ g) ──────────────────────────────
  { id: 'leche', nombre: 'Leche semidescremada deslactosada', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'leche' }, analogo: 'leche semidescremada deslactosada ≈ leche 2 %',
    fuente: RAW(171267, 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D') },
  { id: 'yogur_griego', nombre: 'Yogur griego natural', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'yogur_griego' }, fuente: RAW(170903, 'Yogurt, Greek, plain, lowfat') },
  { id: 'kefir', nombre: 'Kéfir natural', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'kefir' }, fuente: RAW(170904, 'Kefir, lowfat, plain, LIFEWAY') },
  { id: 'bebida_soya', nombre: 'Bebida de soya sin azúcar', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'bebida_soya' },
    fuente: RAW(175215, 'Soymilk (all flavors), unsweetened, with added calcium, vitamins A and D', {
      completar: Object.fromEntries(['vitA', 'vitE', 'vitK', 'folato', 'colina', 'zinc', 'selenio'].map((n) =>
        [n, { fdc: 172456, desc: 'Soymilk, original and vanilla, with added calcium, vitamins A and D' }])),
    }) },
  { id: 'queso_cottage', nombre: 'Queso cottage', rol: 'proteico', forma: 'crudo', gran: 5,
    compra: { item: 'queso_cottage' }, fuente: RAW(172182, 'Cheese, cottage, lowfat, 2% milkfat') },

  // ── Productos de marca (etiqueta del usuario, 11-dic-2026) ─────────────
  { id: 'proteina_chocolate', nombre: 'Proteína vegetal de chocolate', rol: 'proteico', forma: 'seco', gran: 5,
    compra: { item: 'proteina_chocolate' },
    fuente: {
      etiqueta: { porcion: 33, kcal: 109, prot: 15, carb: 10, grasa: 2.9, grasaSat: 0.7, fibra: 8,
        azucares: 2.5, sodio: 161, vitA: 130, vitC: 18, hierro: 6, calcio: 183 },
      analogoFdc: 174276, analogoDesc: 'Soy protein isolate', analogoEscala: 'prot',
    } },
  { id: 'proteina_vainilla', nombre: 'Proteína vegetal de vainilla', rol: 'proteico', forma: 'seco', gran: 5,
    compra: { item: 'proteina_vainilla' },
    fuente: {
      // Misma etiqueta que la de chocolate mientras no haya etiqueta propia (§5.5).
      etiqueta: { porcion: 33, kcal: 109, prot: 15, carb: 10, grasa: 2.9, grasaSat: 0.7, fibra: 8,
        azucares: 2.5, sodio: 161, vitA: 130, vitC: 18, hierro: 6, calcio: 183 },
      analogoFdc: 174276, analogoDesc: 'Soy protein isolate', analogoEscala: 'prot',
    } },
  { id: 'bebida_almendras', nombre: 'Bebida de almendras en polvo', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'bebida_almendras' },
    fuente: {
      etiqueta: { porcion: 28, kcal: 109, prot: 2.4, carb: 21, grasa: 2.3, grasaSat: 0.5, fibra: 2.1,
        azucares: 5.4, sodio: 98, vitA: 141, vitC: 12, hierro: 3.3, calcio: 653 },
      analogoFdc: 170567, analogoDesc: 'Nuts, almonds', analogoEscala: 'grasa',
    } },
  { id: 'granola', nombre: 'Granola', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'granola' },
    fuente: {
      etiqueta: { porcion: 30, kcal: 115, prot: 2, carb: 23, grasa: 2, grasaSat: 1, fibra: 2,
        azucares: 7, sodio: 25, vitA: 0, vitC: 0, hierro: 0.7, calcio: 20 },
      analogoFdc: 171646, analogoDesc: 'Cereals ready-to-eat, granola, homemade', analogoEscala: 'kcal',
    } },

  // ── Carbohidratos del almuerzo (peso listo para servir) ────────────────
  { id: 'arroz_integral', nombre: 'Arroz integral', rol: 'energetico', forma: 'cocido', gran: 5,
    compra: { item: 'arroz_integral', factor: 0.39 },
    fuente: RAW(169704, "Rice, brown, long-grain, cooked (Includes foods for USDA's Food Distribution Program)") },
  { id: 'arroz_blanco', nombre: 'Arroz blanco', rol: 'energetico', forma: 'cocido', gran: 5,
    compra: { item: 'arroz_blanco', factor: 0.37 },
    fuente: RAW(169757, 'Rice, white, long-grain, regular, unenriched, cooked without salt') },
  { id: 'pasta_integral', nombre: 'Pasta integral', rol: 'energetico', forma: 'cocido', gran: 5,
    compra: { item: 'pasta_integral', factor: 0.40 },
    fuente: RAW(168910, "Pasta, whole-wheat, cooked (Includes foods for USDA's Food Distribution Program)") },
  { id: 'quinua', nombre: 'Quinua', rol: 'energetico', forma: 'cocido', gran: 5,
    compra: { item: 'quinua', factor: 0.35 }, fuente: RAW(168917, 'Quinoa, cooked') },
  { id: 'papa', nombre: 'Papa', rol: 'energetico', forma: 'cocido', gran: 1,
    compra: { item: 'papa' }, fuente: RAW(170093, 'Potatoes, baked, flesh and skin, without salt') },

  // ── Proteínas del almuerzo ─────────────────────────────────────────────
  { id: 'pechuga', nombre: 'Pechuga', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'pechuga', factor: 1.34 },
    fuente: RAW(171477, 'Chicken, broilers or fryers, breast, meat only, cooked, roasted') },
  { id: 'pernil', nombre: 'Pernil sin piel', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'pernil', factor: 1.9 },
    fuente: RAW(172380, 'Chicken, broilers or fryers, leg, meat only, cooked, roasted') },
  { id: 'sardinas', nombre: 'Sardinas en salsa de tomate', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'sardinas' },
    fuente: RAW(175140, 'Fish, sardine, Pacific, canned in tomato sauce, drained solids with bone') },
  { id: 'atun', nombre: 'Atún en agua sin sal', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'atun' },
    fuente: RAW(171986, 'Fish, tuna, light, canned in water, without salt, drained solids', {
      completar: Object.fromEntries(['vitA', 'vitD', 'vitE', 'vitK', 'colina'].map((n) =>
        [n, { fdc: 173709, desc: "Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)" }])),
    }) },
  { id: 'salmon', nombre: 'Salmón', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'salmon', factor: 1.34 }, fuente: RAW(175168, 'Fish, salmon, Atlantic, farmed, cooked, dry heat') },
  { id: 'tilapia', nombre: 'Tilapia', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'tilapia', factor: 1.34 }, fuente: RAW(175177, 'Fish, tilapia, cooked, dry heat') },
  { id: 'cerdo', nombre: 'Lomo de cerdo', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'cerdo', factor: 1.34 },
    fuente: RAW(168250, 'Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted') },
  { id: 'res', nombre: 'Res magra (posta o bola)', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'res', factor: 1.34 },
    fuente: RAW(170633, 'Beef, round, eye of round roast, boneless, separable lean only, trimmed to 0" fat, all grades, cooked, roasted') },

  // ── Legumbres (peso listo para servir) ─────────────────────────────────
  { id: 'lentejas', nombre: 'Lentejas', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'lentejas', factor: 0.46 },
    fuente: RAW(172421, 'Lentils, mature seeds, cooked, boiled, without salt') },
  { id: 'frijoles', nombre: 'Fríjoles', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'frijoles', factor: 0.46 },
    fuente: RAW(175194, 'Beans, kidney, red, mature seeds, cooked, boiled, without salt') },
  { id: 'garbanzos', nombre: 'Garbanzos', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'garbanzos', factor: 0.46 },
    fuente: RAW(173757, 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt') },

  // ── Verduras del almuerzo (mezclas) ────────────────────────────────────
  { id: 'ensalada', nombre: 'Ensalada (lechuga, pepino, tomate, zanahoria)', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'verduras_ensalada', factor: 1.2 },
    fuente: { mezcla: [
      RAW(169249, 'Lettuce, green leaf, raw'), RAW(168409, 'Cucumber, with peel, raw'),
      RAW(170457, 'Tomatoes, red, ripe, raw, year round average'), RAW(170393, 'Carrots, raw'),
    ] } },
  { id: 'verduras_crudas', nombre: 'Verduras crudas (lechuga, pepino, tomate, zanahoria)', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'verduras_ensalada', factor: 1.2 },
    fuente: { mezcla: [
      RAW(169249, 'Lettuce, green leaf, raw'), RAW(168409, 'Cucumber, with peel, raw'),
      RAW(170457, 'Tomatoes, red, ripe, raw, year round average'), RAW(170393, 'Carrots, raw'),
    ] } },
  { id: 'verduras_cocidas', nombre: 'Verduras (zanahoria, brócoli, habichuela)', rol: 'fijo', forma: 'cocido', gran: 5,
    compra: { item: 'verduras_cocinar' },
    fuente: { mezcla: [
      RAW(170394, 'Carrots, cooked, boiled, drained, without salt'),
      RAW(169967, 'Broccoli, cooked, boiled, drained, without salt'),
      RAW(169141, 'Beans, snap, green, cooked, boiled, drained, without salt'),
    ] } },
  { id: 'salsa_tomate', nombre: 'Salsa de tomate (solo tomate)', rol: 'fijo', forma: 'cocido', gran: 5,
    compra: { item: 'tomate_salsa', factor: 1.25 }, fuente: RAW(170050, 'Tomatoes, red, ripe, cooked') },
];

// Suplementos (S1, S2): dosis diaria por persona con el interruptor activo.
export const SUPLEMENTOS = [
  { id: 'vitamina_c', nombre: 'Vitamina C en polvo', gramosDia: 0.15, aporta: { vitC: 150 } },
  { id: 'creatina', nombre: 'Creatina', gramosDia: 5, aporta: {} },
];

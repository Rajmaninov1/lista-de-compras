// Catálogo de alimentos escrito a mano (§5.1). Sin imports: lo leen la app
// (a través de foods.js) y tools/usda-extract.mjs.
//
// fuente:
//   { fdc, desc, completar? }            registro USDA SR Legacy (desc literal de food.csv)
//   { mezcla: [{ fdc, desc, completar? }] } promedio en partes iguales
//   { etiqueta: {...}, analogoFdc, analogoDesc, analogoEscala }  producto de marca
// completar: { <nutriente>: { fdc, desc } } para nutrientes que el registro no trae.
// analogo: texto con el motivo cuando el registro USDA es un equivalente cercano.
// compra: { item, factor? }  o, para mezclas, { partes: [{ item, frac, factor? }] }: cada parte
//   recibe frac del peso servido × factor (desperdicio al limpiar: corazón, puntas, tallos).
//   Las fracciones son las de la mezcla nutricional (partes iguales) y suman 1.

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
  // Antes iban en mezclas fijas («Ensalada», «Verduras»); ahora se combinan con la selección múltiple.
  // Peso limpio; la compra suma lo que se bota (hojas externas, puntas, cáscara).
  { id: 'lechuga', nombre: 'Lechuga', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'lechuga', factor: 1.1 }, fuente: RAW(169249, 'Lettuce, green leaf, raw') },
  { id: 'pepino', nombre: 'Pepino', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'pepino', factor: 1.05 }, fuente: RAW(168409, 'Cucumber, with peel, raw') },
  { id: 'zanahoria', nombre: 'Zanahoria', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'zanahoria', factor: 1.12 }, fuente: RAW(170393, 'Carrots, raw') },
  { id: 'habichuela', nombre: 'Habichuela', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'habichuela', factor: 1.12 }, fuente: RAW(169961, 'Beans, snap, green, raw') },

  // ── Hojas verdes ───────────────────────────────────────────────────────
  { id: 'espinaca', nombre: 'Espinaca', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'espinaca' }, fuente: RAW(168462, 'Spinach, raw') },
  { id: 'acelga', nombre: 'Acelga', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'acelga' }, fuente: RAW(169991, 'Chard, swiss, raw') },
  // Repollo: hoja verde barata y fácil de conseguir; la compra suma hojas externas y corazón.
  { id: 'repollo', nombre: 'Repollo', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'repollo', factor: 1.15 }, fuente: RAW(169975, 'Cabbage, raw') },
  // ── Proteínas del desayuno ─────────────────────────────────────────────
  // entero: se sirve en unidades enteras (nunca medio huevo).
  { id: 'huevo', nombre: 'Huevo', rol: 'proteico', forma: 'crudo', gran: 0.5, gPorUnidad: 52, entero: true,
    compra: { item: 'huevos' }, fuente: RAW(171287, 'Egg, whole, raw, fresh') },
  { id: 'queso_campesino', nombre: 'Queso campesino', rol: 'proteico', forma: 'crudo', gran: 5,
    compra: { item: 'queso_campesino' }, analogo: 'queso campesino ≈ queso fresco',
    fuente: RAW(172223, 'Cheese, fresh, queso fresco') },
  // ── Panes y cereales ───────────────────────────────────────────────────
  { id: 'pan_integral', nombre: 'Pan tajado integral', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'pan_integral' }, fuente: RAW(172688, 'Bread, whole-wheat, commercially prepared') },
  { id: 'arepa_maiz', nombre: 'Arepa de maíz blanco', rol: 'energetico', forma: 'seco', gran: 5, gPorUnidad: 90,
    compra: { item: 'arepa_maiz' },
    fuente: RAW(168070, 'Restaurant, Latino, arepa (unleavened cornmeal bread)', {
      completar: Object.fromEntries(['vitC', 'vitD', 'folato'].map((n) =>
        [n, { fdc: 175036, desc: 'Tortillas, ready-to-bake or -fry, corn' }])),
    }) },
  // Arepa artesanal de maíz amarillo: USDA no tiene un registro propio; se usa el de la arepa latina
  // (el mismo que la blanca). El maíz amarillo aporta además algo de carotenos, que aquí no se cuentan.
  { id: 'arepa_amarilla', nombre: 'Arepa de maíz amarillo artesanal', rol: 'energetico', forma: 'seco', gran: 5, gPorUnidad: 90,
    compra: { item: 'arepa_amarilla' }, analogo: 'arepa artesanal de maíz amarillo ≈ arepa latina (USDA)',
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
  // ── Ingredientes colombianos añadidos (dic-2026) ──────────────────────
  { id: 'cacao', nombre: 'Cacao en polvo sin azúcar', rol: 'fijo', forma: 'seco', gran: 1,
    compra: { item: 'cacao' }, fuente: RAW(169593, 'Cocoa, dry powder, unsweetened') },
  // Plátano, yuca, mazorca y ahuyama: peso crudo comestible; la compra suma cáscara, tusa o semillas.
  { id: 'platano', nombre: 'Plátano maduro', rol: 'energetico', forma: 'crudo', gran: 5,
    compra: { item: 'platano', factor: 1.5 }, fuente: RAW(169130, 'Plantains, yellow, raw') },
  { id: 'yuca', nombre: 'Yuca', rol: 'energetico', forma: 'crudo', gran: 5,
    compra: { item: 'yuca', factor: 1.25 }, fuente: RAW(169985, 'Cassava, raw') },
  { id: 'mazorca', nombre: 'Mazorca (granos)', rol: 'energetico', forma: 'crudo', gran: 5,
    compra: { item: 'mazorca', factor: 2 }, fuente: RAW(169998, 'Corn, sweet, yellow, raw') },
  { id: 'ahuyama', nombre: 'Ahuyama', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'ahuyama', factor: 1.35 },
    fuente: RAW(169295, 'Squash, winter, butternut, raw', {
      completar: { colina: { fdc: 170489, desc: 'Squash, winter, all varieties, raw' } },
    }) },
  // ── Frutos secos y semillas ────────────────────────────────────────────
  { id: 'almendras', nombre: 'Almendras sin sal', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'almendras' }, fuente: RAW(170567, 'Nuts, almonds') },
  { id: 'mani', nombre: 'Maní sin sal', rol: 'energetico', forma: 'seco', gran: 1,
    compra: { item: 'mani' }, fuente: RAW(173806, 'Peanuts, all types, dry-roasted, without salt') },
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
  // ── Frutas ─────────────────────────────────────────────────────────────
  // gPorUnidad y tamanos: la parte que se come. En las de cáscara o semilla, compra.factor pasa a fruta
  // entera (desperdicio de USDA): es lo que se pesa y se paga en la tienda.
  { id: 'guayaba', nombre: 'Guayaba', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 100,
    compra: { item: 'guayaba' }, fuente: RAW(173044, 'Guavas, common, raw') },
  { id: 'naranja', nombre: 'Naranja', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 150,
    compra: { item: 'naranja', factor: 1.37 } /* entera: 27 % de cáscara y semillas (USDA) */, fuente: RAW(169097, 'Oranges, raw, all commercial varieties') },
  { id: 'mandarina', nombre: 'Mandarina', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 90,
    compra: { item: 'mandarina', factor: 1.351 } /* entera: 26 % de cáscara y semillas (USDA) */, fuente: RAW(169105, 'Tangerines, (mandarin oranges), raw') },
  { id: 'papaya', nombre: 'Papaya', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'papaya' }, fuente: RAW(169926, 'Papayas, raw') },
  { id: 'fresa', nombre: 'Fresa', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'fresa' }, fuente: RAW(167762, 'Strawberries, raw') },
  { id: 'mango', nombre: 'Mango', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 200,
    compra: { item: 'mango', factor: 1.449 } /* entera: 31 % de cáscara y semilla (USDA) */, fuente: RAW(169910, 'Mangos, raw') },
  { id: 'pina', nombre: 'Piña', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'pina' }, fuente: RAW(169124, 'Pineapple, raw, all varieties') },
  { id: 'mora', nombre: 'Mora', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'mora' }, fuente: RAW(173946, 'Blackberries, raw') },
  { id: 'banano', nombre: 'Banano', rol: 'fijo', forma: 'crudo', gran: 0.5,
    tamanos: { mediano: 120, pequeno: 80 },
    compra: { item: 'banano', factor: 1.562 } /* entera: 36 % de cáscara (USDA) */, fuente: RAW(173944, 'Bananas, raw') },
  { id: 'manzana', nombre: 'Manzana', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 180,
    compra: { item: 'manzana' },
    fuente: RAW(171688, "Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)") },
  { id: 'pera', nombre: 'Pera', rol: 'fijo', forma: 'crudo', gran: 5, gPorUnidad: 170,
    compra: { item: 'pera' }, fuente: RAW(169118, 'Pears, raw') },
  { id: 'arandanos', nombre: 'Arándanos', rol: 'fijo', forma: 'crudo', gran: 5,
    compra: { item: 'arandanos' }, fuente: RAW(171711, 'Blueberries, raw') },
  { id: 'aguacate', nombre: 'Aguacate', rol: 'energetico', forma: 'crudo', gran: 5, gPorUnidad: 150,
    compra: { item: 'aguacate', factor: 1.493 } /* entera: 33 % de cáscara y semilla (USDA) */, fuente: RAW(171705, 'Avocados, raw, all commercial varieties') },

  // ── Aceite ─────────────────────────────────────────────────────────────
  // alCocinar: se usa en la preparación; no se sirve por plato (sale en el total «Para cocinar»).
  { id: 'aceite', nombre: 'Aceite de girasol', rol: 'energetico', forma: 'liquido', gran: 1, alCocinar: true,
    compra: { item: 'aceite', factor: 1 / 0.92 }, fuente: RAW(171025, 'Oil, sunflower, linoleic, (approx. 65%)') },

  // ── Lácteos y bebidas de la cena (ml ≈ g) ──────────────────────────────
  { id: 'leche', nombre: 'Leche semidescremada deslactosada', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'leche' }, analogo: 'leche semidescremada deslactosada ≈ leche 2 %',
    fuente: RAW(171267, 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D') },
  { id: 'yogur_griego', nombre: 'Yogur griego natural', rol: 'proteico', forma: 'liquido', gran: 5,
    compra: { item: 'yogur_griego' }, fuente: RAW(170903, 'Yogurt, Greek, plain, lowfat') },
  // ── Productos de marca (etiqueta del usuario, 11-dic-2026) ─────────────
  // Proteína vegetal en polvo (chocolate o vainilla: misma etiqueta; se unificaron en un solo alimento).
  { id: 'proteina_vegetal', nombre: 'Proteína vegetal en polvo', rol: 'proteico', forma: 'seco', gran: 5,
    compra: { item: 'proteina_vegetal' },
    fuente: {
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
  // Bebida en polvo con proteína de suero, crema de coco y colágeno (contiene leche y pescado),
  // fortificada: colágeno marino hidrolizado ZOI, 510 g (D1). Etiqueta por porción de 30 g (1 ½ cucharadas dosificadoras); sin azúcares añadidos.
  { id: 'bebida_proteica', nombre: 'Bebida proteica en polvo (suero, coco y colágeno)', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'bebida_proteica' },
    fuente: {
      etiqueta: { porcion: 30, kcal: 92, prot: 14, carb: 5.2, grasa: 1.8, grasaSat: 0.8, fibra: 0,
        azucares: 2.5, sodio: 26, vitA: 680, vitC: 72, hierro: 7.9, calcio: 645,
        vitD: 15, vitE: 7.5, b1: 0.79, b2: 0.96, b3: 12, b6: 1.1, b12: 2.1, magnesio: 56, zinc: 7.2, selenio: 40 },
      analogoFdc: 173177, analogoDesc: 'Beverages, Whey protein powder isolate', analogoEscala: 'prot',
    } },
  { id: 'granola', nombre: 'Granola', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'granola' },
    fuente: {
      etiqueta: { porcion: 30, kcal: 115, prot: 2, carb: 23, grasa: 2, grasaSat: 1, fibra: 2,
        azucares: 7, sodio: 25, vitA: 0, vitC: 0, hierro: 0.7, calcio: 20 },
      analogoFdc: 171646, analogoDesc: 'Cereals ready-to-eat, granola, homemade', analogoEscala: 'kcal',
    } },

  // Hojuelas de maíz no azucaradas (tipo corn flakes, no las escarchadas). Etiqueta de Kellogg's Corn
  // Flakes hecha en Colombia (porción de 30 g: 109 kcal, 2,8 g de azúcares, 89 mg de sodio). Hierro y
  // calcio sin contar la fortificación (no la declara lo consultado): los de la harina de maíz sin
  // enriquecer, para no inflar el hierro de la cena.
  { id: 'hojuelas_maiz', nombre: 'Hojuelas de maíz', rol: 'energetico', forma: 'seco', gran: 5,
    compra: { item: 'hojuelas_maiz' },
    fuente: {
      etiqueta: { porcion: 30, kcal: 109, prot: 2.1, carb: 25, grasa: 0.2, grasaSat: 0.1, fibra: 0.8,
        azucares: 2.8, sodio: 89, vitA: 0, vitC: 0, hierro: 0.3, calcio: 1 },
      analogoFdc: 168929, analogoDesc: 'Cornmeal, degermed, unenriched, yellow', analogoEscala: 'kcal',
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
  { id: 'papa', nombre: 'Papa', rol: 'energetico', forma: 'cocido', gran: 5,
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
  // En tienda no hay versión «sin sal» (Éxito, D1): se usa el registro con sal.
  { id: 'atun', nombre: 'Atún en agua', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'atun' },
    fuente: RAW(173709, "Fish, tuna, light, canned in water, drained solids (Includes foods for USDA's Food Distribution Program)") },
  { id: 'salmon', nombre: 'Salmón', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'salmon', factor: 1.34 }, fuente: RAW(175168, 'Fish, salmon, Atlantic, farmed, cooked, dry heat') },
  { id: 'tilapia', nombre: 'Tilapia', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'tilapia', factor: 1.34 }, fuente: RAW(175177, 'Fish, tilapia, cooked, dry heat') },
  { id: 'trucha', nombre: 'Trucha arcoíris', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'trucha', factor: 1.34 }, fuente: RAW(173718, 'Fish, trout, rainbow, farmed, cooked, dry heat') },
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
  // Arveja verde congelada (la que usa el hogar: la seca no ablanda ni en olla a presión). Cocida pesa
  // lo mismo que congelada.
  { id: 'arveja', nombre: 'Arveja verde congelada', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'arveja', factor: 1 },
    fuente: RAW(170017, 'Peas, green, frozen, cooked, boiled, drained, without salt') },
  { id: 'garbanzos', nombre: 'Garbanzos', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'garbanzos', factor: 0.46 },
    fuente: RAW(173757, 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt') },
  // Soya texturizada («carne de soya»), hidratada: 1 parte seca + 2 de agua → pesa el triple. Es harina de
  // soya desgrasada extruida: la «etiqueta» es la de USDA 174275 para 30 g secos (90 g hidratados); el resto
  // de nutrientes, del mismo registro escalado por la proteína.
  { id: 'soya', nombre: 'Soya texturizada', rol: 'proteico', forma: 'cocido', gran: 5,
    compra: { item: 'soya', factor: 1 / 3 },
    fuente: {
      etiqueta: { porcion: 90, kcal: 98, prot: 15.4, carb: 10.2, grasa: 0.4, grasaSat: 0.04, fibra: 5.3,
        azucares: 5.6, sodio: 6, vitA: 0.6, vitC: 0, hierro: 2.8, calcio: 72 },
      analogoFdc: 174275, analogoDesc: 'Soy flour, defatted', analogoEscala: 'prot',
    } },

  { id: 'salsa_tomate', nombre: 'Salsa de tomate natural (solo tomate maduro, sin azúcar; no es ketchup)', rol: 'fijo', forma: 'cocido', gran: 5,
    compra: { item: 'tomate_salsa', factor: 1.25 }, fuente: RAW(170050, 'Tomatoes, red, ripe, cooked') },
];

// Suplemento no nutricional: creatina, 3 g/día por persona con el interruptor «Uso de creatina» activo.
// No aporta nutrientes a las metas; solo entra en la lista de compras.
export const SUPLEMENTOS = [
  { id: 'creatina', nombre: 'Creatina', gramosDia: 3, aporta: {} },
];

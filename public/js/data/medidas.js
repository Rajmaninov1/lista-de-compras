// Medidas de cocina de cada alimento (vista sencilla): cuántos gramos (o ml) caben en una taza, una
// cucharada, una palma, un puñado, una tajada o una unidad. Son aproximadas: sirven para servir y cocinar
// sin báscula; las cuentas de la app siguen en gramos exactos. Taza de 240 ml; cucharada de 15 ml.
// taza / tazaCrudo: g por taza servido (cocido) y en crudo (arroz, pasta y legumbres en seco).
// palma / palmaCrudo: trozo de carne o pescado del tamaño de la palma de la mano, sin los dedos.
// envase: hojas (espinaca, acelga) en cantidad: desde medio envase se cuentan como en la lista de compras
// (bolsa de 300 g, paquete de 500 g), no en decenas de tazas: 200 g de espinaca cruda son ~7 tazas.
// pieza: hojas que se compran enteras (lechuga batavia, repollo): desde un cuarto de pieza se cuentan en piezas,
// como en la lista: «½ lechuga», «2 lechugas», «¼ de repollo», no «20 tazas».
// soloCda: se mide siempre con cucharadas (semillas, polvos, aceite). cda: g por cucharada si no es taza/16.
// Referencias: USDA FoodData Central (porciones «1 cup», «1 tbsp») y tablas de medidas caseras del ICBF.

export const MEDIDAS = {
  // Verduras y hojas (picadas, crudas)
  tomate: { taza: 180 }, calabacin: { taza: 125 }, cebollin: { taza: 100 }, puerro: { taza: 90 },
  champinon: { taza: 70 }, pimenton: { taza: 150 }, brocoli: { taza: 90 }, lechuga: { taza: 40, pieza: [400, 'lechuga', 'lechugas'] },
  pepino: { taza: 105 }, zanahoria: { taza: 125 }, habichuela: { taza: 100 }, espinaca: { taza: 30, envase: [300, 'bolsa', 'bolsas'] },
  acelga: { taza: 36, envase: [500, 'paquete', 'paquetes'] }, repollo: { taza: 90, pieza: [1200, 'repollo', 'repollos'] }, platano: { taza: 150 }, yuca: { taza: 200 },
  mazorca: { taza: 145 }, ahuyama: { taza: 115 },
  // Frutas en trozos (las que se cuentan por unidad ya van en unidades)
  papaya: { taza: 145 }, fresa: { taza: 150 }, pina: { taza: 165 }, mora: { taza: 145 }, arandanos: { taza: 150 },
  // Proteínas
  queso_campesino: { tajada: 30 },
  pechuga: { palma: 100, palmaCrudo: 130 }, pernil: { palma: 100, palmaCrudo: 160 }, salmon: { palma: 100, palmaCrudo: 130 },
  tilapia: { palma: 100, palmaCrudo: 130 }, trucha: { palma: 100, palmaCrudo: 130 }, cerdo: { palma: 100, palmaCrudo: 130 },
  res: { palma: 100, palmaCrudo: 130 },
  atun: { taza: 150 }, sardinas: { unidad: 40, nombre: ['sardina', 'sardinas'] },
  // Granos, cereales y panes
  pan_integral: { tajada: 28 }, tostadas_integrales: { unidad: 10, nombre: ['tostada', 'tostadas'] },
  avena: { taza: 80 }, granola: { taza: 110 }, hojuelas_maiz: { taza: 30 },
  arroz_integral: { taza: 195, tazaCrudo: 190 }, arroz_blanco: { taza: 160, tazaCrudo: 185 },
  pasta_integral: { taza: 140, tazaCrudo: 90 }, quinua: { taza: 185, tazaCrudo: 170 }, papa: { taza: 155, tazaCrudo: 150 },
  // Legumbres
  lentejas: { taza: 200, tazaCrudo: 190 }, soya: { taza: 180, tazaCrudo: 90 }, frijoles: { taza: 170, tazaCrudo: 185 }, garbanzos: { taza: 165, tazaCrudo: 200 },
  arveja: { taza: 160, tazaCrudo: 135 },
  // Frutos secos y semillas
  almendras: { punado: 28 }, mani: { punado: 28 },
  semillas_girasol: { cda: 9, soloCda: true }, semillas_calabaza: { cda: 8, soloCda: true }, chia: { cda: 12, soloCda: true },
  linaza: { cda: 7, soloCda: true }, ajonjoli: { cda: 9, soloCda: true },
  // Líquidos, polvos y salsas
  aceite: { cda: 14, soloCda: true }, leche: { taza: 240 }, yogur_griego: { taza: 230 },
  cacao: { cda: 5, soloCda: true }, proteina_vegetal: { cda: 8, soloCda: true }, bebida_almendras: { cda: 8, soloCda: true },
  bebida_proteica: { cda: 8, soloCda: true }, salsa_tomate: { taza: 245 },
  creatina: { cda: 9, soloCda: true },
};

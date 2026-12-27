// Rotaciones anteriores del menú variado (escritas a mano al regenerar rotation.js).
// Sirven para pasar la semana en curso a la rotación vigente: una ranura que conserva el
// valor que le daba una rotación anterior se considera no tocada por el usuario.
export const ROTACIONES_ANTERIORES = [
  { // v13 (c65ef34)
    desayuno: {
      fruta: ['guayaba', 'mora', 'kiwi'], verdura: ['tomate_calabacin', 'tomate', 'champinon'], hoja: ['espinaca', 'kale'],
      proteina: ['huevos', 'huevos_claras', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol'],
    },
    cena: {
      fruta: ['banano', 'fresa', 'mora'], base: ['leche', 'bebida_soya'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      cereal: ['avena_granola', 'avena'], semilla: ['chia', 'linaza'],
    },
  },
  { // ensalada por ingredientes (ab17a7d)
    desayuno: {
      fruta: ['guayaba', 'mora', 'naranja'], verdura: ['tomate_calabacin', 'brocoli_tomate', 'tomate'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol', 'mani'],
    },
    cena: {
      fruta: ['banano', 'fresa', 'mora'], base: ['leche', 'yogur_griego'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      cereal: ['avena_granola', 'avena'], semilla: ['chia', 'linaza'],
    },
  },
  { // con ahuyama en la cena (db746b0)
    desayuno: {
      fruta: ['guayaba', 'mora', 'naranja'], verdura: ['tomate_calabacin', 'brocoli_tomate', 'tomate'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol'],
    },
    cena: {
      fruta: ['banano', 'fresa', 'mora'], base: ['leche', 'yogur_griego'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      cereal: ['avena_granola', 'avena'], semilla: ['chia', 'linaza'], verdura: ['ninguna', 'ahuyama'],
    },
  },
  { // frutas y verduras comunes (cb558ed)
    desayuno: {
      fruta: ['guayaba', 'mora'], verdura: ['tomate_calabacin', 'verduras_cocidas', 'brocoli_tomate'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol'],
    },
    cena: {
      fruta: ['banano', 'guayaba'], base: ['leche', 'yogur_griego'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      cereal: ['avena_granola', 'avena', 'mazorca'], semilla: ['chia', 'linaza', 'ajonjoli'], verdura: ['ninguna', 'acelga'],
    },
  },
  { // con bebida proteica (681ead9)
    desayuno: {
      fruta: ['guayaba', 'mora'], verdura: ['tomate_calabacin', 'verduras_cocidas', 'brocoli'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol', 'mani'],
    },
    cena: {
      fruta: ['banano', 'guayaba'], base: ['leche', 'yogur_griego'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      complemento: ['bebida_almendras', 'bebida_proteica'], cereal: ['avena_granola', 'avena', 'mazorca'], semilla: ['chia', 'linaza'],
      verdura: ['ninguna', 'ensalada', 'tomate'],
    },
  },
  { // proteína vegetal unificada (09c562d)
    desayuno: {
      fruta: ['guayaba', 'mora'], verdura: ['tomate_calabacin', 'verduras_cocidas', 'brocoli'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol', 'mani'],
    },
    cena: {
      fruta: ['banano', 'guayaba'], base: ['leche', 'yogur_griego'], complemento: ['bebida_almendras', 'bebida_proteica'],
      cereal: ['avena_granola', 'avena', 'mazorca'], semilla: ['chia', 'linaza', 'ajonjoli'], verdura: ['ninguna', 'ensalada', 'tomate'],
    },
  },
  { // catálogo reducido (ab4d8cd)
    desayuno: {
      fruta: ['guayaba', 'mora', 'naranja'], verdura: ['tomate_calabacin', 'tomate', 'champinon'], hoja: ['espinaca', 'acelga'],
      proteina: ['huevos', 'huevos_queso'], pan: ['pan_integral', 'tortilla_integral'], fruto_seco: ['almendras', 'semillas_girasol'],
    },
    cena: {
      fruta: ['banano', 'fresa', 'mora'], base: ['leche', 'yogur_griego'], proteina: ['proteina_vegetal', 'proteina_vegetal'],
      cereal: ['avena_granola', 'avena'], semilla: ['chia', 'linaza'],
    },
  },
];

// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 47 ítems (PDF: 38).
// Notas lun→dom, variado: 97.73 / 97.76 / 97.90 / 97.67 / 99.66 / 97.40 / 97.23
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.28 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora"],
    verdura: ["tomate_calabacin","verduras_cocidas","brocoli_tomate"],
    hoja: ["espinaca","acelga"],
    proteina: ["huevos","huevos_queso"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol"],
  },
  cena: {
    fruta: ["banano","guayaba"],
    base: ["leche","yogur_griego"],
    proteina: ["proteina_chocolate","proteina_vainilla"],
    cereal: ["avena_granola","avena","mazorca"],
    semilla: ["chia","linaza","ajonjoli"],
    verdura: ["ninguna","acelga"],
  },
};

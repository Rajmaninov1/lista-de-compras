// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 48 ítems (PDF: 38).
// Notas lun→dom, variado: 97.77 / 97.90 / 97.72 / 97.87 / 99.45 / 97.33 / 97.20
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.28 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora","naranja"],
    verdura: ["tomate_calabacin","brocoli_tomate","tomate"],
    hoja: ["espinaca","acelga"],
    proteina: ["huevos","huevos_queso"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol"],
  },
  cena: {
    fruta: ["banano","fresa","mora"],
    base: ["leche","yogur_griego"],
    proteina: ["proteina_chocolate","proteina_vainilla"],
    cereal: ["avena_granola","avena"],
    semilla: ["chia","linaza"],
    verdura: ["ninguna","ahuyama"],
  },
};

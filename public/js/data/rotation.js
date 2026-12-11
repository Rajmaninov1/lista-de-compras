// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 45 ítems (PDF: 35).
// Notas lun→dom, variado: 97.35 / 98.29 / 97.42 / 97.81 / 99.16 / 98.19 / 97.76
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.20 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora","kiwi"],
    verdura: ["tomate_calabacin","tomate","champinon"],
    hoja: ["espinaca","kale"],
    proteina: ["huevos","huevos_claras","huevos_queso"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol"],
  },
  cena: {
    fruta: ["banano","fresa","mora"],
    base: ["leche","bebida_soya"],
    proteina: ["proteina_chocolate","proteina_vainilla"],
    cereal: ["avena_granola","avena"],
    semilla: ["chia","linaza"],
  },
};

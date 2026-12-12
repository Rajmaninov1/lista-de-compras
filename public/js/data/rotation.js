// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 48 ítems (PDF: 38).
// Notas lun→dom, variado: 97.96 / 97.16 / 97.72 / 97.50 / 99.06 / 97.08 / 96.60
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.20 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora","naranja"],
    verdura: ["tomate_calabacin","brocoli_tomate","tomate"],
    hoja: ["espinaca","acelga"],
    proteina: ["huevos","huevos_queso"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol","mani"],
  },
  cena: {
    fruta: ["banano","fresa","mora"],
    base: ["leche","yogur_griego"],
    proteina: ["proteina_chocolate","proteina_vainilla"],
    cereal: ["avena_granola","avena"],
    semilla: ["chia","linaza"],
  },
};

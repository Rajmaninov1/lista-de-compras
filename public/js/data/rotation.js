// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 48 ítems (PDF: 38).
// Notas lun→dom, variado: 97.89 / 99.53 / 97.87 / 99.35 / 99.08 / 100.00 / 99.32
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.28 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora"],
    verdura: ["tomate_calabacin","calabacin","ensalada"],
    hoja: ["espinaca","acelga","repollo"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol","mani"],
  },
  cena: {
    fruta: ["banano","guayaba"],
    base: ["leche","yogur_griego"],
    complemento: ["bebida_almendras","bebida_proteica"],
    cereal: ["avena_granola","avena","mazorca"],
    semilla: ["chia","linaza","ajonjoli"],
  },
};

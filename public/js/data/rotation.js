// GENERADO por tools/gen-rotacion.mjs (§14.2). No editar a mano: «npm run rotacion».
// Rotación del menú inicial variado. Día i = 0…5 (lunes–sábado) e i = 7 (domingo);
// cada ranura usa rot[(i + desfase) % rot.length], con desfase = posición de la ranura.
// Lista de compras (hogar por defecto): 46 ítems (PDF: 38).
// Notas lun→dom, variado: 97.76 / 99.19 / 97.66 / 99.32 / 98.95 / 99.96 / 99.03
// Notas lun→dom, PDF:     97.72 / 98.11 / 97.60 / 98.28 / 99.71 / 97.76 / 97.39
export const ROTACION = {
  desayuno: {
    fruta: ["guayaba","mora"],
    verdura: ["tomate_calabacin","calabacin","brocoli"],
    hoja: ["espinaca","repollo"],
    pan: ["pan_integral","tortilla_integral"],
    fruto_seco: ["almendras","semillas_girasol","mani"],
  },
  cena: {
    fruta: ["banano","guayaba"],
    complemento: ["bebida_almendras","bebida_proteica"],
    cereal: ["avena_granola","avena","mazorca"],
    semilla: ["chia","linaza","ajonjoli"],
  },
};

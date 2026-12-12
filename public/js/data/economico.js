// Menú inicial «Económico» (§14.6): ajuste específico de este hogar, dic-2026. No son reglas
// generales de la app. Parte del menú variado y cambia:
//   - cena: leche como base (el yogur griego es lo más caro por gramo de proteína y puntúa menos);
//   - desayuno: siempre huevos con queso campesino (preferencia del hogar para sostener la dieta);
//   - almuerzo: la proteína de cada día, la más barata con la que el día queda ≥ 97 para el hogar
//     por defecto, con ninguna proteína más de 2 veces, res o cerdo una vez, sin atún y el jueves
//     (fajitas) con cerdo o pollo. Costes por 100 g de proteína con precios de Éxito y D1.
export const ECONOMICO = {
  desayuno: { proteina: 'huevos_queso' },
  cena: { base: 'leche' },
  proteinaAlmuerzo: { lun: 'pernil', mar: 'cerdo', mie: 'pernil', jue: 'pechuga', vie: 'trucha', sab: 'pechuga', dom: 'trucha' },
};

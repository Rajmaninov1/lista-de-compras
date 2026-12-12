// Menú inicial «Económico» (§14.6): ajuste específico de este hogar, dic-2026. No son reglas
// generales de la app. Parte del menú variado y cambia:
//   - cena: leche como base (el yogur griego es lo más caro por gramo de proteína y puntúa menos);
//   - desayuno: siempre huevos con queso campesino (preferencia del hogar para sostener la dieta);
//   - almuerzo: 3 días de pescado graso o semigraso (sardinas ×2, trucha), 3 de pollo y 1 de cerdo,
//     la combinación más barata con la que cada día queda ≥ 97 para el hogar por defecto: ninguna
//     proteína más de 2 veces, sin atún y el jueves (fajitas) con cerdo o pollo. Costes por 100 g
//     de proteína con precios de Éxito y D1 (sardinas de D1 a $7.000 los 280 g escurridos).
export const ECONOMICO = {
  desayuno: { proteina: 'huevos_queso' },
  cena: { base: 'leche' },
  proteinaAlmuerzo: { lun: 'pernil', mar: 'sardinas', mie: 'pernil', jue: 'cerdo', vie: 'sardinas', sab: 'pechuga', dom: 'trucha' },
};

// Menú inicial «Económico» (§14.6): ajuste específico de este hogar, dic-2026. No son reglas
// generales de la app. Desayunos y cenas fijos por día (propuesta del hogar, ajustada para que
// cada día quede ≥ 97 para el hogar por defecto):
//   - desayuno: siempre huevos con queso campesino (preferencia del hogar para sostener la dieta);
//     pan barato (avena, arepa, pan integral) y frutas y semillas económicas;
//   - cena: leche como base (yogur casero solo el domingo), avena sin granola, almendras molidas o
//     bebida de almendras, papaya, banano o mango;
//   - ningún desayuno completo ni ninguna cena completa se repite más de 2 veces por semana;
//   - almuerzo: 3 días de pescado graso o semigraso (sardinas ×2, trucha), 3 de pollo y 1 de cerdo,
//     la combinación más barata con la que cada día queda ≥ 97: ninguna proteína más de 2 veces,
//     sin atún y el jueves (fajitas) con cerdo o pollo. Costes por 100 g de proteína con precios
//     de Éxito y D1 (sardinas de D1 a $7.000 los 280 g escurridos).
const des = (verdura, pan, fruto_seco, fruta) => ({ verdura, hoja: 'espinaca', proteina: 'huevos_queso', pan, fruto_seco, fruta });
const cen = (base, complemento, semilla, fruta) => ({ base, proteina: 'proteina_chocolate', complemento, cereal: 'avena', semilla, fruta });

export const ECONOMICO = {
  desayuno: {
    lun: des('tomate_puerro', 'avena', 'semillas_girasol', 'naranja'),
    mar: des('tomate_cebollin', 'avena', 'semillas_girasol', 'pina'),
    mie: des('tomate', 'pan_integral', 'mani', 'naranja'),
    jue: des('tomate', 'avena', 'semillas_girasol', 'naranja'),
    vie: des('tomate_puerro', 'arepa_maiz', 'mani', 'papaya'),
    sab: des('tomate_cebollin', 'arepa_maiz', 'semillas_girasol', 'papaya'),
    dom: des('tomate_puerro', 'pan_integral', 'mani', 'papaya'),
  },
  cena: {
    lun: cen('leche', 'bebida_almendras', 'chia', 'banano'),
    mar: cen('leche', 'bebida_almendras', 'linaza', 'banano'),
    mie: cen('leche', 'almendras_molidas', 'linaza', 'banano'),
    jue: cen('leche', 'bebida_almendras', 'linaza', 'papaya'),
    vie: cen('leche', 'almendras_molidas', 'ajonjoli', 'papaya'),
    sab: cen('leche', 'almendras_molidas', 'ajonjoli', 'papaya'),
    dom: cen('yogur_griego', 'almendras_molidas', 'ajonjoli', 'mango'),
  },
  proteinaAlmuerzo: { lun: 'pernil', mar: 'sardinas', mie: 'pernil', jue: 'cerdo', vie: 'sardinas', sab: 'pechuga', dom: 'trucha' },
};

// Menú inicial «Económico» (§14.6): la semana del 7 al 13 de dic. de 2026 tal como la dejó el
// hogar (copia de su lc:semana, sin pines; cambios mínimos anotados abajo). Ajuste específico de este hogar, no reglas
// generales de la app. Criterios con los que se armó:
//   - desayuno: siempre huevos con queso campesino (preferencia del hogar para sostener la dieta);
//     ningún desayuno completo ni ninguna cena completa se repite más de 2 veces por semana;
//   - cena: leche como base (yogur casero el domingo), avena sin granola, frutas baratas;
//   - almuerzo: ninguna proteína más de 2 veces, res o cerdo una vez (cerdo, sábado), sin atún, el
//     jueves (fajitas) con pollo; pescado graso o semigraso 2 días (sardinas y trucha);
//   - cada día ≥ 97 para el hogar por defecto (2 H + 2 M). Cambios sobre la semana guardada:
//     chía en vez de linaza la cena del miércoles, y verduras cocidas en vez de ensalada el almuerzo
//     del jueves y del domingo, para seguir en 97 con los ajustes prácticos de las porciones.
// almuerzo[dia] = { plato, ranuras }: el plato fija las cantidades base; las ranuras, las opciones.
export const ECONOMICO = {
  desayuno: {
    lun: { verdura: 'tomate_puerro', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    mar: { verdura: 'tomate_cebollin', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tostadas_integrales', fruto_seco: 'semillas_girasol', fruta: 'pina' },
    mie: { verdura: 'tomate', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tostadas_integrales', fruto_seco: 'mani', fruta: 'naranja' },
    jue: { verdura: 'tomate', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tostadas_integrales', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    vie: { verdura: 'tomate_puerro', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tostadas_integrales', fruto_seco: 'mani', fruta: 'papaya' },
    sab: { verdura: 'tomate_cebollin', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'papaya' },
    dom: { verdura: 'tomate_puerro', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tostadas_integrales', fruto_seco: 'almendras', fruta: 'papaya' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'chia', fruta: 'banano' },
    mar: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'chia', fruta: 'banano' },
    jue: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'papaya' },
    vie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    sab: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    dom: { base: 'yogur_griego', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'mango' },
  },
  almuerzo: {
    lun: { plato: 'pdf_lun', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'pernil', legumbre: 'sin_legumbre', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mar: { plato: 'pdf_mar', ranuras: { carbohidrato: 'pasta_integral', proteina: 'pechuga', legumbre: 'sin_legumbre', verdura: 'verduras_cocidas', acompanamiento: 'salsa_tomate' } },
    mie: { plato: 'pdf_mie', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pernil', legumbre: 'lentejas', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    jue: { plato: 'pdf_jue', ranuras: { carbohidrato: 'tortillas', proteina: 'pechuga', legumbre: 'sin_legumbre', verdura: 'verduras_cocidas', acompanamiento: 'aguacate' } },
    vie: { plato: 'pdf_vie', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'sardinas', legumbre: 'sin_legumbre', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    sab: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'cerdo', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_dom', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'trucha', legumbre: 'sin_legumbre', verdura: 'verduras_cocidas', acompanamiento: 'salsa_tomate' } },
  },
};

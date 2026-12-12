// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».
// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para
// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida
// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del
// desayuno como mucho 3; cada legumbre como mucho 2; verdura del almuerzo como mucho 4. Costos con precios del hogar
// (dic-2026) y algunas estimaciones.
// Notas lun→dom: 97.07 / 97.30 / 97.00 / 97.32 / 97.16 / 97.33 / 97.00 · semana 97.27
// Costo estimado de la semana (hogar por defecto, sin suplementos): $294 mil · sin topes de variedad $273 mil · económico $386 mil
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    mar: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'guayaba' },
    mie: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos_queso', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    jue: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    vie: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    sab: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'naranja' },
    dom: { verdura: 'brocoli_tomate', hoja: 'acelga', proteina: 'huevos', pan: 'tortilla_integral', fruto_seco: 'semillas_calabaza', fruta: 'papaya' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mar: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'banano' },
    jue: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'papaya' },
    vie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'papaya' },
    sab: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    dom: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'manzana' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'garbanzos', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mar: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'garbanzos', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pernil', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    jue: { plato: 'pdf_mie', ranuras: { carbohidrato: 'arepa_maiz', proteina: 'pernil', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    vie: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'huevo', legumbre: 'arveja', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    sab: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'sardinas', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'sardinas', legumbre: 'arveja', verdura: 'ensalada', acompanamiento: 'ninguno' } },
  },
};

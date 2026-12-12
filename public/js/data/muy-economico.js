// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».
// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para
// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida
// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del
// desayuno como mucho 3; legumbre y verdura del almuerzo como mucho 4. Costos con precios del hogar
// (dic-2026) y algunas estimaciones.
// Notas lun→dom: 97.39 / 97.08 / 97.29 / 97.47 / 97.04 / 97.07 / 97.01 · semana 97.04
// Costo estimado de la semana (hogar por defecto, sin suplementos): $295 mil · sin topes de variedad $273 mil · económico $386 mil
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos_queso', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    mar: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    mie: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos_queso', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    jue: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    vie: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos_queso', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    sab: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos_queso', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    dom: { verdura: 'tomate_pimenton', hoja: 'acelga', proteina: 'huevos', pan: 'tortilla_integral', fruto_seco: 'almendras', fruta: 'papaya' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mar: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'banano' },
    jue: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    vie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    sab: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'chia', fruta: 'papaya' },
    dom: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'chia', fruta: 'manzana' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'sardinas', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mar: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    jue: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'sardinas', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    vie: { plato: 'pdf_mie', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'pernil', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    sab: { plato: 'pdf_mie', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pernil', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'cerdo', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
  },
};

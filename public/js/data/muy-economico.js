// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».
// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para
// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida
// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del
// desayuno como mucho 3; cada legumbre como mucho 2 y nunca en días seguidos; verdura del almuerzo como
// mucho 4; pescado graso (sardinas, trucha o salmón) 2 días o más, con arveja o garbanzos; verduras cocidas, sin ensalada cruda; repollo en una comida por día como mucho y nunca con legumbre;
// una sola proteína en polvo por noche; almuerzo con mínimos servibles (core/portions.js). Costos: precios mayoristas
// del SIPSA del DANE (Bucaramanga, 19 al 24 de diciembre de 2026) × 1.23; lo que el SIPSA no cubre, con precios del hogar (dic-2026).
// Notas lun→dom: 98.69 / 99.00 / 98.94 / 99.50 / 97.14 / 98.28 / 97.09 · semana 98.44
// Costo estimado de la semana (hogar por defecto, sin suplementos): $283 mil · sin topes de variedad $244 mil · económico $363 mil
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'banano' },
    mar: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'banano' },
    mie: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'banano' },
    jue: { verdura: 'tomate_calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'mango' },
    vie: { verdura: 'ahuyama', hoja: 'acelga', proteina: 'huevos_queso', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'mango' },
    sab: { verdura: 'ahuyama', hoja: 'repollo', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'guayaba' },
    dom: { verdura: 'ahuyama', hoja: 'espinaca', proteina: 'huevos_queso', pan: 'tortilla_integral', fruto_seco: 'semillas_calabaza', fruta: 'guayaba' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'yogur_griego_extra', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mar: { base: 'leche', proteina: 'yogur_griego_extra', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mie: { base: 'leche', proteina: 'yogur_griego_extra', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'ajonjoli', fruta: 'banano' },
    jue: { base: 'leche', proteina: 'yogur_griego_extra', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'mango' },
    vie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    sab: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'linaza', fruta: 'mango' },
    dom: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'mango' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'sardinas', legumbre: 'garbanzos', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    mar: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'huevo', legumbre: 'lentejas', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'huevo', legumbre: 'garbanzos', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    jue: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pernil', legumbre: 'lentejas', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    vie: { plato: 'pdf_vie', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'pernil', legumbre: 'sin_legumbre', verdura: 'repollo', acompanamiento: 'ninguno' } },
    sab: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_integral', proteina: 'sardinas', legumbre: 'arveja', verdura: 'acelga', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_vie', ranuras: { carbohidrato: 'arroz_integral', proteina: 'tilapia', legumbre: 'sin_legumbre', verdura: 'repollo', acompanamiento: 'ninguno' } },
  },
};

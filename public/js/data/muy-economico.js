// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».
// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para
// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida
// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del
// desayuno como mucho 3; cada legumbre como mucho 2 y nunca en días seguidos; verdura del almuerzo como
// mucho 4; pescado graso (sardinas, trucha o salmón) 2 días o más, con arveja o garbanzos; verduras cocidas, sin ensalada cruda. Costos: precios mayoristas
// del SIPSA del DANE (Bucaramanga, 19 al 24 de diciembre de 2026) × 1.23; lo que el SIPSA no cubre, con precios del hogar (dic-2026).
// Notas lun→dom: 99.64 / 99.29 / 99.66 / 99.79 / 100.00 / 99.82 / 99.17 · semana 99.58
// Costo estimado de la semana (hogar por defecto, sin suplementos): $263 mil · sin topes de variedad $225 mil · económico $360 mil
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'banano' },
    mar: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'banano' },
    mie: { verdura: 'calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'banano' },
    jue: { verdura: 'tomate_calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'mango' },
    vie: { verdura: 'tomate_calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'mango' },
    sab: { verdura: 'tomate_calabacin', hoja: 'repollo', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'mango' },
    dom: { verdura: 'ahuyama', hoja: 'repollo', proteina: 'huevos', pan: 'tortilla_integral', fruto_seco: 'semillas_calabaza', fruta: 'guayaba' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano', verdura: 'repollo' },
    mar: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano', verdura: 'repollo' },
    mie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano', verdura: 'ninguna' },
    jue: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'mango', verdura: 'repollo' },
    vie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'mango', verdura: 'repollo' },
    sab: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'mango', verdura: 'ninguna' },
    dom: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'guayaba', verdura: 'repollo' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'sardinas', legumbre: 'arveja', verdura: 'repollo', acompanamiento: 'ninguno' } },
    mar: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pechuga', legumbre: 'garbanzos', verdura: 'repollo', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pechuga', legumbre: 'sin_legumbre', verdura: 'repollo', acompanamiento: 'ninguno' } },
    jue: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'tilapia', legumbre: 'sin_legumbre', verdura: 'repollo', acompanamiento: 'ninguno' } },
    vie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'tilapia', legumbre: 'garbanzos', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    sab: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'sardinas', legumbre: 'arveja', verdura: 'calabacin', acompanamiento: 'ninguno' } },
    dom: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arepa_maiz', proteina: 'pernil', legumbre: 'lentejas', verdura: 'calabacin', acompanamiento: 'ninguno' } },
  },
};

// GENERADO por tools/gen-muy-economico.mjs (§14.7). No editar a mano: «npm run muy-economico».
// Menú inicial «Muy económico»: la semana de menor costo con nota ≥ 97 cada día y en la semana para
// el hogar por defecto (2 H + 2 M), con topes de variedad (TOPES en la herramienta): ninguna comida
// completa ni proteína de almuerzo más de 2 veces; fruta, pan, fruto seco, carbohidrato y verdura del
// desayuno como mucho 3; cada legumbre como mucho 2 y nunca en días seguidos; verdura del almuerzo como
// mucho 4; pescado graso (sardinas, trucha o salmón) 2 días o más, con arveja o garbanzos. Costos con precios del hogar
// (dic-2026) y algunas estimaciones.
// Notas lun→dom: 100.00 / 97.53 / 100.00 / 99.99 / 100.00 / 99.23 / 97.04 · semana 98.98
// Costo estimado de la semana (hogar por defecto, sin suplementos): $252 mil · sin topes de variedad $228 mil · económico $386 mil
// Ajuste a mano tras unificar la proteína vegetal: la cena del sábado lleva ajonjolí (en vez de linaza)
// para no repetir 3 veces la misma cena; sábado 99,18.
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'ahuyama', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    mar: { verdura: 'ahuyama', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    mie: { verdura: 'ahuyama', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'guayaba' },
    jue: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'mani', fruta: 'banano' },
    vie: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'banano' },
    sab: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'banano' },
    dom: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos', pan: 'platano', fruto_seco: 'semillas_calabaza', fruta: 'naranja' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'guayaba', verdura: 'ninguna' },
    mar: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'guayaba', verdura: 'ninguna' },
    mie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'guayaba', verdura: 'ninguna' },
    jue: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano', verdura: 'ninguna' },
    vie: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'linaza', fruta: 'banano', verdura: 'ninguna' },
    sab: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'bebida_proteica', cereal: 'avena', semilla: 'ajonjoli', fruta: 'banano', verdura: 'ninguna' },
    dom: { base: 'leche', proteina: 'proteina_vegetal', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'naranja', verdura: 'ninguna' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'lentejas', verdura: 'acelga', acompanamiento: 'ninguno' } },
    mar: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'sardinas', legumbre: 'garbanzos', verdura: 'acelga', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'lentejas', verdura: 'acelga', acompanamiento: 'ninguno' } },
    jue: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pernil', legumbre: 'garbanzos', verdura: 'acelga', acompanamiento: 'ninguno' } },
    vie: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'pernil', legumbre: 'arveja', verdura: 'ahuyama', acompanamiento: 'ninguno' } },
    sab: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'huevo', legumbre: 'sin_legumbre', verdura: 'ahuyama', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_mar', ranuras: { carbohidrato: 'arepa_maiz', proteina: 'sardinas', legumbre: 'arveja', verdura: 'ahuyama', acompanamiento: 'ninguno' } },
  },
};

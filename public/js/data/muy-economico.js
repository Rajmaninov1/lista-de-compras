// Menú inicial «Muy económico» (§14.7): la semana del hogar del 7 al 13 de dic. de 2026, partida de
// la propuesta de tools/gen-muy-economico.mjs, con los días reordenados para que ninguna legumbre se
// repita en días seguidos (tampoco de domingo a lunes) y dos ajustes mínimos para que cada día quede
// ≥ 97 en su nuevo lugar: jueves con tortilla integral y sábado con brócoli y tomate en el desayuno.
// Escrito a mano (la herramienta no lo sobrescribe). Topes de variedad de la herramienta respetados.
// Notas lun→dom (hogar por defecto): 97.55 / 98.07 / 97.11 / 97.03 / 97.16 / 97.03 / 97.00 · semana 97.38
// Costo estimado de la semana (hogar por defecto, sin suplementos): $300 mil
export const MUY_ECONOMICO = {
  desayuno: {
    lun: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'semillas_girasol', fruta: 'guayaba' },
    mar: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    mie: { verdura: 'tomate', hoja: 'acelga', proteina: 'huevos', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    jue: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos_queso', pan: 'tortilla_integral', fruto_seco: 'mani', fruta: 'naranja' },
    vie: { verdura: 'tomate_cebollin', hoja: 'acelga', proteina: 'huevos', pan: 'arepa_maiz', fruto_seco: 'semillas_girasol', fruta: 'naranja' },
    sab: { verdura: 'brocoli_tomate', hoja: 'acelga', proteina: 'huevos_queso', pan: 'avena', fruto_seco: 'mani', fruta: 'guayaba' },
    dom: { verdura: 'brocoli_tomate', hoja: 'acelga', proteina: 'huevos', pan: 'tortilla_integral', fruto_seco: 'semillas_calabaza', fruta: 'papaya' },
  },
  cena: {
    lun: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    mar: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'papaya' },
    mie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'banano' },
    jue: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'papaya' },
    vie: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'papaya' },
    sab: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'almendras_molidas', cereal: 'avena', semilla: 'ajonjoli', fruta: 'banano' },
    dom: { base: 'leche', proteina: 'proteina_chocolate', complemento: 'bebida_almendras', cereal: 'avena', semilla: 'linaza', fruta: 'manzana' },
  },
  almuerzo: {
    lun: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pechuga', legumbre: 'garbanzos', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mar: { plato: 'pdf_mie', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'sardinas', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    mie: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pernil', legumbre: 'garbanzos', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    jue: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'cerdo', legumbre: 'frijoles', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    vie: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_blanco', proteina: 'huevo', legumbre: 'arveja', verdura: 'ensalada', acompanamiento: 'ninguno' } },
    sab: { plato: 'lentejas_huevo', ranuras: { carbohidrato: 'arroz_integral', proteina: 'pernil', legumbre: 'lentejas', verdura: 'verduras_cocidas', acompanamiento: 'ninguno' } },
    dom: { plato: 'pdf_sab', ranuras: { carbohidrato: 'arroz_integral_papa', proteina: 'sardinas', legumbre: 'arveja', verdura: 'ensalada', acompanamiento: 'ninguno' } },
  },
};

// Cena: tazón lácteo con proteína, cereal, semilla y fruta (sin verdura).
// Cada opción trae la porción de referencia para un adulto de REF_KCAL (core/portions.js).

import { g, u, it, opt, MEZCLA_FRUTA } from './cantidades.js';

export const CENA = {
  id: 'cena',
  nombre: 'Cena',
  ranuras: [
    {
      id: 'base', etiqueta: 'Base', porDefecto: 'leche', editable: true,
      criterio: 'mismos gramos de proteína',
      opciones: [
        opt('leche', 'Leche semidescremada deslactosada', it('leche', g(200))),
        opt('yogur_griego', 'Yogur griego natural', it('yogur_griego', g(65))),
        // Sin lácteos: agua con proteína vegetal (la proteína de la leche); la bebida de almendras aporta el calcio.
        { ...opt('agua_proteina', 'Agua con proteína vegetal (sin lácteos)', it('proteina_vegetal', g(20))), alternativa: ['lacteos'] },
        // Sin lácteos ni suplementos: bebida de almendras (sin proteína en polvo).
        { ...opt('bebida_almendras_base', 'Bebida de almendras (sin lácteos)', it('bebida_almendras', g(40))), alternativa: ['lacteos'] },
      ],
    },
    {
      id: 'proteina', etiqueta: 'Proteína', porDefecto: 'proteina_vegetal', editable: true,
      criterio: 'mismos gramos de proteína',
      opciones: [
        opt('proteina_vegetal', 'Proteína vegetal', it('proteina_vegetal', g(33))),
        opt('yogur_griego_extra', 'Yogur griego (porción adicional)', it('yogur_griego', g(150))),
        // Sin suplementos y sin lácteos: semillas de calabaza (la más proteica del catálogo).
        { ...opt('semillas_calabaza_prot', 'Semillas de calabaza', it('semillas_calabaza', g(30))), alternativa: ['suplementos'] },
      ],
    },
    {
      id: 'complemento', etiqueta: 'Complemento', porDefecto: 'bebida_almendras', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('bebida_almendras', 'Bebida de almendras en polvo', it('bebida_almendras', g(28))),
        opt('almendras_molidas', 'Almendras molidas', it('almendras', g(19))),
        opt('bebida_proteica', 'Bebida proteica en polvo', it('bebida_proteica', g(35))),
        // En lugar de la bebida proteica (lleva suero de leche y colágeno de pescado) cuando se excluye.
        { ...opt('proteina_vegetal_extra', 'Proteína vegetal (porción adicional)', it('proteina_vegetal', g(28))), alternativa: ['vegetariano', 'lacteos', 'pescado'] },
        // Sin frutos secos ni suplementos no queda otro complemento: semillas de calabaza (proteína y zinc).
        { ...opt('semillas_calabaza_extra', 'Semillas de calabaza (porción adicional)', it('semillas_calabaza', g(19))), alternativa: ['frutos_secos', 'suplementos'] },
      ],
    },
    {
      id: 'cereal', etiqueta: 'Cereal', porDefecto: 'avena_granola', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('avena_granola', 'Avena y granola', it('avena', g(18)), it('granola', g(30))),
        opt('avena', 'Avena', it('avena', g(48))),
        opt('avena_cacao', 'Avena con cacao', it('avena', g(45)), it('cacao', g(8))),
        opt('hojuelas_maiz', 'Hojuelas de maíz', it('hojuelas_maiz', g(51))),
        opt('granola', 'Granola', it('granola', g(49))),
        // Sin plátano maduro ni mazorca: no combinan con un tazón de leche o yogur (pedido del hogar).
      ],
    },
    {
      id: 'semilla', etiqueta: 'Semilla', porDefecto: 'chia', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('chia', 'Chía', it('chia', g(10))),
        opt('linaza', 'Linaza molida', it('linaza', g(9))),
        opt('semillas_calabaza', 'Semillas de calabaza', it('semillas_calabaza', g(9))),
        opt('ajonjoli', 'Ajonjolí', it('ajonjoli', g(8))),
      ],
    },
    {
      id: 'fruta', etiqueta: 'Fruta', porDefecto: 'banano', editable: true,
      criterio: 'mismas kcal',
      mezcla: MEZCLA_FRUTA,
      opciones: [
        opt('banano', 'Banano', it('banano', u(1, 'mediano'))),
        opt('fresa', 'Fresa', it('fresa', g(335))),
        opt('mango', 'Mango', it('mango', g(180))),
        opt('papaya', 'Papaya', it('papaya', g(250))),
        opt('manzana', 'Manzana', it('manzana', g(205))),
        opt('pera', 'Pera', it('pera', g(185))),
        opt('arandanos', 'Arándanos', it('arandanos', g(185))),
        opt('mora', 'Mora', it('mora', g(250))),
        // Frutas que antes eran solo del desayuno (mismas kcal: H ≈ 107 · M ≈ 71)
        opt('guayaba', 'Guayaba', it('guayaba', g(155))),
        opt('naranja', 'Naranja', it('naranja', g(230))),
        opt('mandarina', 'Mandarina', it('mandarina', g(200))),
        opt('pina', 'Piña', it('pina', g(215))),
      ],
    },
    // Sin verdura: la cena es un tazón lácteo con proteína de chocolate o vainilla, y la verdura no
    // combina (pedido del hogar). Las verduras van en el desayuno y el almuerzo.
  ],
};

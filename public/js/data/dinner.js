// Cena: dos tipos. El tazón (CENA): leche o yogur con proteína, cereal, semilla y fruta (sin verdura).
// La salada caliente (CENA_SALADA): huevos, queso, fríjoles o soya con arepa o pan, verdura y fruta.
// Cada opción trae la porción de referencia para un adulto de REF_KCAL (core/portions.js).

import { g, u, it, opt, MEZCLA_FRUTA } from './cantidades.js';
import { opcionesVerdura, MEZCLA_VERDURA, ALIAS_VERDURA, PARTES_VERDURA } from './verduras.js';
import { DESAYUNO } from './breakfast.js';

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
        // Sin suplementos: la proteína que daban los polvos puede ir en el almuerzo (soya o legumbre).
        { id: 'sin_porcion', nombre: 'Sin porción adicional', vacia: true, items: [], alternativa: ['suplementos'] },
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

// Cena salada caliente: lo de un desayuno colombiano de sal (huevos con arepa y hogao, calentado), con su
// propia verdura. Sirve para quien no quiere tazón de leche y, sin suplementos, para cenar proteína
// sin polvos. Mismas porciones de referencia que el desayuno.
const desayuno = (id) => DESAYUNO.ranuras.find((r) => r.id === id);
export const CENA_SALADA = {
  id: 'cena_salada',
  nombre: 'Cena salada caliente',
  ranuras: [
    {
      id: 'proteina', etiqueta: 'Proteína', porDefecto: 'frijoles', editable: true,
      criterio: 'mismos gramos de proteína',
      opciones: [
        opt('huevos', 'Huevos', it('huevo', u(3))),
        opt('huevos_queso', 'Huevos y queso campesino', it('huevo', u(2)), it('queso_campesino', g(36))),
        opt('queso_campesino', 'Queso campesino', it('queso_campesino', g(110))),
        opt('frijoles', 'Fríjoles (calentado)', it('frijoles', g(150))),
        opt('soya', 'Soya texturizada guisada', it('soya', g(110))),
      ],
    },
    {
      id: 'verdura', etiqueta: 'Verdura', porDefecto: 'tomate+cebollin', editable: true,
      criterio: 'mismos gramos (100 g)',
      mezcla: MEZCLA_VERDURA, alias: ALIAS_VERDURA, partesDe: PARTES_VERDURA,
      opciones: opcionesVerdura(100, { conHojas: false }),
    },
    {
      id: 'pan', etiqueta: 'Arepa o pan', porDefecto: 'arepa_maiz', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('arepa_maiz', 'Arepa de maíz blanco', it('arepa_maiz', g(80))),
        opt('arepa_amarilla', 'Arepa de maíz amarillo artesanal', it('arepa_amarilla', g(80))),
        opt('pan_integral', 'Pan tajado integral', it('pan_integral', g(69))),
        opt('tortilla_integral', 'Tortilla integral', it('tortilla_integral', u(1.5))),
        opt('platano', 'Plátano maduro', it('platano', g(145))),
        opt('mazorca', 'Mazorca', it('mazorca', g(200))),
      ],
    },
    {
      id: 'acompanante', etiqueta: 'Acompañante', porDefecto: 'ninguno', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        { id: 'ninguno', nombre: 'Ninguno', vacia: true, items: [] },
        opt('aguacate', 'Aguacate', it('aguacate', g(40))),
      ],
    },
    {
      // El omega-3 vegetal que en el tazón da la chía: molida en la masa de la arepa o por encima.
      id: 'semilla', etiqueta: 'Semilla', porDefecto: 'linaza', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('linaza', 'Linaza molida (en la masa o por encima)', it('linaza', g(9))),
        opt('chia', 'Chía', it('chia', g(10))),
        opt('ajonjoli', 'Ajonjolí tostado', it('ajonjoli', g(8))),
        opt('semillas_calabaza', 'Semillas de calabaza', it('semillas_calabaza', g(9))),
      ],
    },
    {
      id: 'bebida', etiqueta: 'Bebida', porDefecto: 'leche', editable: true,
      criterio: 'mismos gramos de proteína',
      opciones: [
        opt('leche', 'Vaso de leche', it('leche', g(200))),
        opt('chocolate', 'Chocolate en leche (cacao sin azúcar)', it('leche', g(200)), it('cacao', g(8))),
        // Con los polvos fortificados del tazón (proteína, hierro, calcio y vitaminas), para quien los usa.
        opt('leche_proteina', 'Leche con proteína vegetal', it('leche', g(200)), it('proteina_vegetal', g(25))),
        opt('bebida_almendras', 'Bebida de almendras en polvo', it('bebida_almendras', g(28))),
        { id: 'sin_bebida', nombre: 'Sin bebida (agua)', vacia: true, items: [] },
      ],
    },
    { ...desayuno('fruta'), porDefecto: 'mandarina' },
    desayuno('aceite'),
  ],
};

// Tipos de cena: la elección guarda `tipo` en el día solo para la salada (sin `tipo`: tazón).
export const TIPOS_CENA = [
  { id: 'tazon', nombre: 'Tazón (leche o yogur)', plantilla: CENA },
  { id: 'salada', nombre: 'Salada caliente', plantilla: CENA_SALADA },
];
export const TIPO_CENA = Object.fromEntries(TIPOS_CENA.map((t) => [t.id, t]));

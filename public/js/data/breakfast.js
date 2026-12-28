// Desayuno: huevos (o queso), verdura, hoja verde, pan o avena, fruto seco y fruta.
// Cada opción trae la porción de referencia para un adulto de REF_KCAL (core/portions.js).
// Criterio de equivalencia de las alternativas (anotado en cada ranura):
//   verduras y hojas → mismos gramos · fruta, pan, frutos secos → mismas kcal ·
//   proteínas → mismos gramos de proteína.

import { VERDURAS_COMUNES, itemsVerdura } from './verduras.js';
import { g, u, it, opt } from './cantidades.js';

export const DESAYUNO = {
  id: 'desayuno',
  nombre: 'Desayuno',
  ranuras: [
    {
      id: 'verdura', etiqueta: 'Verdura', porDefecto: 'tomate_calabacin', editable: true,
      criterio: 'mismos gramos (100 g)',
      // Lista común con almuerzo y cena (verduras.js); las hojas tienen su propia ranura.
      opciones: VERDURAS_COMUNES.filter((v) => !v.soloAlmuerzoCena)
        .map((v) => ({ id: v.id, nombre: v.nombre, items: itemsVerdura(v, 100) })),
    },
    {
      id: 'hoja', etiqueta: 'Hoja verde', porDefecto: 'espinaca', editable: true,
      criterio: 'mismos gramos',
      opciones: [
        opt('espinaca', 'Espinaca', it('espinaca', g(50))),
        opt('acelga', 'Acelga', it('acelga', g(50))),
        opt('repollo', 'Repollo', it('repollo', g(50))),
      ],
    },
    {
      id: 'proteina', etiqueta: 'Proteína', porDefecto: 'huevos', editable: true,
      criterio: 'mismos gramos de proteína',
      opciones: [
        opt('huevos', 'Huevos', it('huevo', u(3))),
        opt('huevos_queso', 'Huevos y queso campesino', it('huevo', u(2)), it('queso_campesino', g(36))),
        opt('queso_campesino', 'Queso campesino', it('queso_campesino', g(110))),
      ],
    },
    {
      id: 'pan', etiqueta: 'Pan', porDefecto: 'pan_integral', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('pan_integral', 'Pan tajado integral', it('pan_integral', g(69))),
        opt('arepa_maiz', 'Arepa de maíz blanco', it('arepa_maiz', g(80))),
        opt('tostadas_integrales', 'Tostadas integrales', it('tostadas_integrales', g(57))),
        opt('tortilla_integral', 'Tortilla integral', it('tortilla_integral', u(1.5))),
        opt('avena', 'Avena en hojuelas', it('avena', g(46))),
        opt('avena_cacao', 'Avena con cacao', it('avena', g(40)), it('cacao', g(10))),
        opt('platano', 'Plátano maduro', it('platano', g(145))),
        opt('mazorca', 'Mazorca', it('mazorca', g(200))),
      ],
    },
    {
      id: 'fruto_seco', etiqueta: 'Fruto seco', porDefecto: 'almendras', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('almendras', 'Almendras sin sal', it('almendras', g(20))),
        opt('mani', 'Maní sin sal', it('mani', g(20))),
        opt('semillas_girasol', 'Semillas de girasol', it('semillas_girasol', g(20))),
        opt('semillas_calabaza', 'Semillas de calabaza', it('semillas_calabaza', g(21))),
      ],
    },
    {
      id: 'fruta', etiqueta: 'Fruta', porDefecto: 'guayaba', editable: true,
      criterio: 'mismas kcal',
      opciones: [
        opt('guayaba', 'Guayaba', it('guayaba', g(100))),
        opt('naranja', 'Naranja', it('naranja', g(145))),
        opt('mandarina', 'Mandarina', it('mandarina', g(130))),
        opt('papaya', 'Papaya', it('papaya', g(160))),
        opt('fresa', 'Fresa', it('fresa', g(210))),
        opt('mango', 'Mango', it('mango', g(115))),
        opt('pina', 'Piña', it('pina', g(135))),
        opt('mora', 'Mora', it('mora', g(160))),
        // Frutas que antes eran solo de la cena (mismas kcal ≈ 68)
        opt('banano', 'Banano', it('banano', u(1, 'pequeno'))),
        opt('manzana', 'Manzana', it('manzana', g(130))),
        opt('pera', 'Pera', it('pera', g(120))),
        opt('arandanos', 'Arándanos', it('arandanos', g(120))),
      ],
    },
    {
      id: 'aceite', etiqueta: 'Aceite', porDefecto: 'aceite', editable: false,
      opciones: [opt('aceite', 'Aceite de girasol', it('aceite', g(5)))],
    },
  ],
};

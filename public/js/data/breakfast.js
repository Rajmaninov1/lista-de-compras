// Desayuno: huevos (o queso), verdura, hoja verde, pan o avena, fruto seco y fruta.
// Cada opción trae la porción de referencia para un adulto de REF_KCAL (core/portions.js).
// Criterio de equivalencia de las alternativas (anotado en cada ranura):
//   verduras y hojas → mismos gramos · fruta, pan, frutos secos → mismas kcal ·
//   proteínas → mismos gramos de proteína.

import { opcionesVerdura, MEZCLA_VERDURA, ALIAS_VERDURA, PARTES_VERDURA } from './verduras.js';
import { g, u, it, opt, MEZCLA_FRUTA } from './cantidades.js';

export const DESAYUNO = {
  id: 'desayuno',
  nombre: 'Desayuno',
  ranuras: [
    {
      id: 'verdura', etiqueta: 'Verdura', porDefecto: 'tomate+calabacin', editable: true,
      criterio: 'mismos gramos (100 g)',
      // Componentes comunes con el almuerzo (verduras.js), mezclables; las hojas tienen su propia ranura.
      mezcla: MEZCLA_VERDURA, alias: ALIAS_VERDURA, partesDe: PARTES_VERDURA,
      opciones: opcionesVerdura(100, { conHojas: false }),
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
        // Sin huevo o sin lácteos: fríjoles del calentado (cocidos).
        { ...opt('frijoles', 'Fríjoles (calentado)', it('frijoles', g(150))), alternativa: ['huevo', 'lacteos'] },
      ],
    },
    {
      id: 'pan', etiqueta: 'Pan o cereal', porDefecto: 'pan_integral', editable: true,
      criterio: 'mismas kcal',
      // Hasta tres, en partes iguales de las kcal (p. ej. arepa y avena). No se mezclan entre sí las dos
      // avenas ni los panes de trigo (pan tajado, tostadas, tortilla).
      mezcla: { max: 3, reparto: 'mismas kcal' },
      opciones: [
        { ...opt('pan_integral', 'Pan tajado integral', it('pan_integral', g(69))), grupo: 'trigo' },
        opt('arepa_maiz', 'Arepa de maíz blanco', it('arepa_maiz', g(80))),
        opt('arepa_amarilla', 'Arepa de maíz amarillo artesanal', it('arepa_amarilla', g(80))),
        { ...opt('tostadas_integrales', 'Tostadas integrales', it('tostadas_integrales', g(57))), grupo: 'trigo' },
        { ...opt('tortilla_integral', 'Tortilla integral', it('tortilla_integral', u(1.5))), grupo: 'trigo' },
        { ...opt('avena', 'Avena en hojuelas', it('avena', g(46))), grupo: 'avena' },
        { ...opt('avena_cacao', 'Avena con cacao', it('avena', g(40)), it('cacao', g(10))), grupo: 'avena' },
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
      mezcla: MEZCLA_FRUTA,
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

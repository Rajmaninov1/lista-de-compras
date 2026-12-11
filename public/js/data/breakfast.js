// Desayuno (§5.2, §5.3). Cantidades base: H = 1.900 kcal, M = 1.230 kcal.
// La opción por defecto de cada ranura reproduce exactamente el PDF.
// Criterio de equivalencia de las alternativas (anotado en cada ranura):
//   verduras y hojas → mismos gramos · fruta, pan, frutos secos → mismas kcal ·
//   proteínas → mismos gramos de proteína.

const g = (H, M = H) => ({ H: { g: H }, M: { g: M } });
const u = (H, M = H) => ({ H: { u: H }, M: { u: M } });
const it = (food, q) => ({ food, ...q });
const opt = (id, nombre, ...items) => ({ id, nombre, items });

export const DESAYUNO = {
  id: 'desayuno',
  nombre: 'Desayuno',
  ranuras: [
    {
      id: 'verdura', etiqueta: 'Verdura', porDefecto: 'tomate_calabacin', editable: true,
      criterio: 'mismos gramos (140 g)',
      opciones: [
        opt('tomate_calabacin', 'Tomate y calabacín', it('tomate', g(80)), it('calabacin', g(60))),
        opt('tomate', 'Tomate', it('tomate', g(140))),
        opt('tomate_cebollin', 'Tomate y cebollín', it('tomate', g(110)), it('cebollin', g(30))),
        opt('tomate_puerro', 'Tomate y puerro', it('tomate', g(110)), it('puerro', g(30))),
        opt('champinon', 'Champiñón', it('champinon', g(140))),
        opt('champinon_tomate', 'Champiñón y tomate', it('champinon', g(70)), it('tomate', g(70))),
        opt('tomate_pimenton', 'Tomate y pimentón', it('tomate', g(80)), it('pimenton', g(60))),
        opt('calabacin_champinon', 'Calabacín y champiñón', it('calabacin', g(70)), it('champinon', g(70))),
        opt('brocoli_tomate', 'Brócoli y tomate', it('brocoli', g(60)), it('tomate', g(80))),
      ],
    },
    {
      id: 'hoja', etiqueta: 'Hoja verde', porDefecto: 'espinaca', editable: true,
      criterio: 'mismos gramos',
      opciones: [
        opt('espinaca', 'Espinaca', it('espinaca', g(54, 80))),
        opt('acelga', 'Acelga', it('acelga', g(54, 80))),
        opt('kale', 'Kale', it('kale', g(54, 80))),
        opt('rugula', 'Rúgula', it('rugula', g(54, 80))),
      ],
    },
    {
      id: 'proteina', etiqueta: 'Proteína', porDefecto: 'huevos', editable: true,
      criterio: 'mismos gramos de proteína (H ≈ 19,6 g · M ≈ 13,1 g)',
      opciones: [
        opt('huevos', 'Huevos', it('huevo', u(3, 2))),
        opt('huevos_claras', 'Huevos y claras', it('huevo', u(2, 1)), it('clara', g(66))),
        opt('huevos_queso', 'Huevos y queso campesino', it('huevo', u(2, 1)), it('queso_campesino', g(36))),
        opt('tofu', 'Tofu firme', it('tofu', g(115, 75))),
        opt('queso_campesino', 'Queso campesino', it('queso_campesino', g(110, 70))),
      ],
    },
    {
      id: 'pan', etiqueta: 'Pan', porDefecto: 'pan_integral', editable: true,
      criterio: 'mismas kcal (H ≈ 174 · M ≈ 88)',
      opciones: [
        opt('pan_integral', 'Pan tajado integral', it('pan_integral', g(69, 35))),
        opt('pan_centeno', 'Pan de centeno', it('pan_centeno', g(67, 34))),
        opt('arepa', 'Arepa de maíz blanco', it('arepa', g(80, 40))),
        opt('tostadas_integrales', 'Tostadas integrales', it('tostadas_integrales', g(57, 29))),
        opt('tortilla_integral', 'Tortilla integral', it('tortilla_integral', u(1.5, 0.5))),
        opt('avena', 'Avena en hojuelas', it('avena', g(46, 23))),
      ],
    },
    {
      id: 'fruto_seco', etiqueta: 'Fruto seco', porDefecto: 'almendras', editable: true,
      criterio: 'mismas kcal (H ≈ 116 · M ≈ 87)',
      opciones: [
        opt('almendras', 'Almendras sin sal', it('almendras', g(20, 15))),
        opt('nueces', 'Nueces', it('nueces', g(18, 13))),
        opt('mani', 'Maní sin sal', it('mani', g(20, 15))),
        opt('maranon', 'Marañón sin sal', it('maranon', g(20, 15))),
        opt('semillas_girasol', 'Semillas de girasol', it('semillas_girasol', g(20, 15))),
        opt('semillas_calabaza', 'Semillas de calabaza', it('semillas_calabaza', g(21, 16))),
      ],
    },
    {
      id: 'fruta', etiqueta: 'Fruta', porDefecto: 'guayaba', editable: true,
      criterio: 'mismas kcal (≈ 68)',
      opciones: [
        opt('guayaba', 'Guayaba', it('guayaba', g(100))),
        opt('naranja', 'Naranja', it('naranja', g(145))),
        opt('mandarina', 'Mandarina', it('mandarina', g(130))),
        opt('papaya', 'Papaya', it('papaya', g(160))),
        opt('fresa', 'Fresa', it('fresa', g(210))),
        opt('kiwi', 'Kiwi', it('kiwi', g(110))),
        opt('mango', 'Mango', it('mango', g(115))),
        opt('pina', 'Piña', it('pina', g(135))),
        opt('maracuya', 'Maracuyá', it('maracuya', g(70))),
        opt('mora', 'Mora', it('mora', g(160))),
      ],
    },
    {
      id: 'aceite', etiqueta: 'Aceite', porDefecto: 'aceite', editable: false,
      opciones: [opt('aceite', 'Aceite de girasol', it('aceite', g(5, 3)))],
    },
  ],
};

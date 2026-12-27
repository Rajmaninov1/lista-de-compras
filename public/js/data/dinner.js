// Cena (§5.2, §5.3). Cantidades base: H = 1.900 kcal, M = 1.230 kcal.
// La opción por defecto reproduce exactamente el PDF.

import { VERDURAS_COMUNES, itemsVerdura } from './verduras.js';

const g = (H, M = H) => ({ H: { g: H }, M: { g: M } });
const it = (food, q) => ({ food, ...q });
const opt = (id, nombre, ...items) => ({ id, nombre, items });

export const CENA = {
  id: 'cena',
  nombre: 'Cena',
  ranuras: [
    {
      id: 'base', etiqueta: 'Base', porDefecto: 'leche', editable: true,
      criterio: 'mismos gramos de proteína (H ≈ 6,6 g · M ≈ 4,3 g)',
      opciones: [
        opt('leche', 'Leche semidescremada deslactosada', it('leche', g(200, 130))),
        opt('yogur_griego', 'Yogur griego natural', it('yogur_griego', g(65, 45))),
      ],
    },
    {
      id: 'proteina', etiqueta: 'Proteína', porDefecto: 'proteina_chocolate', editable: true,
      criterio: 'mismos gramos de proteína (15 g)',
      opciones: [
        opt('proteina_chocolate', 'Proteína vegetal de chocolate', it('proteina_chocolate', g(33))),
        opt('proteina_vainilla', 'Proteína vegetal de vainilla', it('proteina_vainilla', g(33))),
        opt('yogur_griego_extra', 'Yogur griego (porción adicional)', it('yogur_griego', g(150))),
      ],
    },
    {
      id: 'complemento', etiqueta: 'Complemento', porDefecto: 'bebida_almendras', editable: true,
      criterio: 'mismas kcal (H ≈ 109 · M ≈ 70)',
      opciones: [
        opt('bebida_almendras', 'Bebida de almendras en polvo', it('bebida_almendras', g(28, 18))),
        opt('almendras_molidas', 'Almendras molidas', it('almendras', g(19, 12))),
        opt('bebida_proteica', 'Bebida proteica en polvo', it('bebida_proteica', g(35, 25))),
      ],
    },
    {
      id: 'cereal', etiqueta: 'Cereal', porDefecto: 'avena_granola', editable: true,
      criterio: 'mismas kcal (H ≈ 183 · M ≈ 57); la granola es solo para hombres',
      opciones: [
        opt('avena_granola', 'Avena y granola', it('avena', g(18, 15)), it('granola', g(30, 0))),
        opt('avena', 'Avena', it('avena', g(48, 15))),
        opt('avena_cacao', 'Avena con cacao', it('avena', g(45, 15)), it('cacao', g(8, 3))),
        opt('platano', 'Plátano maduro', it('platano', g(150, 45))),
        opt('mazorca', 'Mazorca', it('mazorca', g(215, 65))),
      ],
    },
    {
      id: 'semilla', etiqueta: 'Semilla', porDefecto: 'chia', editable: true,
      criterio: 'mismas kcal (≈ 49)',
      opciones: [
        opt('chia', 'Chía', it('chia', g(10))),
        opt('linaza', 'Linaza molida', it('linaza', g(9))),
        opt('semillas_calabaza', 'Semillas de calabaza', it('semillas_calabaza', g(9))),
        opt('ajonjoli', 'Ajonjolí', it('ajonjoli', g(8))),
      ],
    },
    {
      id: 'fruta', etiqueta: 'Fruta', porDefecto: 'banano', editable: true,
      criterio: 'mismas kcal (H ≈ 107 · M ≈ 71)',
      opciones: [
        opt('banano', 'Banano', { food: 'banano', H: { u: 1, tam: 'mediano' }, M: { u: 1, tam: 'pequeno' } }),
        opt('fresa', 'Fresa', it('fresa', g(335, 225))),
        opt('mango', 'Mango', it('mango', g(180, 120))),
        opt('papaya', 'Papaya', it('papaya', g(250, 165))),
        opt('manzana', 'Manzana', it('manzana', g(205, 135))),
        opt('pera', 'Pera', it('pera', g(185, 125))),
        opt('arandanos', 'Arándanos', it('arandanos', g(185, 125))),
        opt('mora', 'Mora', it('mora', g(250, 165))),
        // Frutas que antes eran solo del desayuno (mismas kcal: H ≈ 107 · M ≈ 71)
        opt('guayaba', 'Guayaba', it('guayaba', g(155, 105))),
        opt('naranja', 'Naranja', it('naranja', g(230, 150))),
        opt('mandarina', 'Mandarina', it('mandarina', g(200, 135))),
        opt('pina', 'Piña', it('pina', g(215, 140))),
      ],
    },
    {
      id: 'verdura', etiqueta: 'Verdura', porDefecto: 'ninguna', editable: true,
      criterio: 'porción fija (opcional): 150 g H · 100 g M',
      opciones: [
        { id: 'ninguna', nombre: 'Ninguna', vacia: true, items: [] },
        // Lista común con desayuno y almuerzo (verduras.js)
        ...VERDURAS_COMUNES.map((v) => ({ id: v.id, nombre: v.nombre, items: itemsVerdura(v, 150, 100) })),
      ],
    },
  ],
};

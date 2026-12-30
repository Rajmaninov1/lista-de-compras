// Escenarios de prueba que no dependen de un menú concreto: los menús por precio se regeneran
// cada semana, así que las pruebas buscan sobre el día que toque un cambio con la propiedad pedida.
import { cambiosDe, estadoOpcion, diaValido, CAMBIO } from '../public/js/core/compat.js';
import { aplicarCambio, ranurasDe, seleccionDe, tocarOpcion } from '../public/js/core/menu.js';

// estadosComida da, en una ranura con mezcla, el estado de marcar o desmarcar cada componente:
// la selección que resulta de tocar `clave`.
export function destino(day, comida, ranura, clave) {
  const r = ranura === 'plato' ? null : ranurasDe(comida, day).find((x) => x.id === ranura);
  return r?.mezcla ? tocarOpcion(r, seleccionDe(comida, day)[ranura], clave) : clave;
}

// Un cambio que deja el día pendiente (🟡: no cumple, pero otro cambio lo arregla). Se prefiere la
// cena, luego el desayuno y por último el almuerzo.
export function cambioQueRompe(day, dia, hogar) {
  const cs = cambiosDe(day, { conPlato: false });
  for (const comida of ['cena', 'desayuno', 'almuerzo']) {
    for (const c of cs.filter((x) => x.comida === comida)) {
      if (estadoOpcion(day, dia, hogar, c.comida, c.ranura, c.opcion).estado === CAMBIO) return c;
    }
  }
  throw new Error(`ningún cambio deja ${dia} pendiente`);
}

// Un cambio de la ranura pedida que deja el día válido (por defecto, la fruta del desayuno).
export function cambioPermitido(day, dia, hogar, comida = 'desayuno', ranura = 'fruta', saltar = 0) {
  const ok = cambiosDe(day, { conPlato: false }).filter((c) => c.comida === comida && c.ranura === ranura
    && diaValido(aplicarCambio(day, c), dia, hogar));
  if (!ok.length) throw new Error(`ningún cambio de ${comida}.${ranura} deja ${dia} válido`);
  return ok[Math.min(saltar, ok.length - 1)];
}

// Empeora un día sin dejarlo pendiente: en cada ranura pedida pone la opción válida de nota más baja.
export async function empeorar(day, dia, hogar, ranuras = [['desayuno', 'fruta'], ['desayuno', 'hoja'], ['desayuno', 'fruto_seco'], ['cena', 'fruta'], ['cena', 'semilla']]) {
  const { valorNotaDia } = await import('../public/js/core/score.js');
  let x = day;
  for (const [comida, ranura] of ranuras) {
    const cs = cambiosDe(x, { conPlato: false }).filter((c) => c.comida === comida && c.ranura === ranura)
      .map((c) => aplicarCambio(x, c)).filter((y) => diaValido(y, dia, hogar));
    for (const y of cs) if (valorNotaDia(y, dia, hogar) < valorNotaDia(x, dia, hogar)) x = y;
  }
  return x;
}

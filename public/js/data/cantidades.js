// Ayudantes para escribir las cantidades base de los menús (desayuno, almuerzo y cena).
// g(H, M): gramos para hombre y mujer · u(H, M): unidades · it(food, q): ítem · opt: opción de ranura.

export const g = (H, M = H) => ({ H: { g: H }, M: { g: M } });
export const u = (H, M = H) => ({ H: { u: H }, M: { u: M } });
export const it = (food, q) => ({ food, ...q });
export const opt = (id, nombre, ...items) => ({ id, nombre, items });

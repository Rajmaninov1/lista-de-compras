// Sazones que rotan por día (pedido del hogar: que la misma base de ingredientes no sepa igual todos
// los días). Baratos, de despensa, y amables con la digestión: nada muy picante (el ají es opcional).
// como: qué hacer, en una línea. compra: lo que hay que tener a mano (despensa o plaza).

export const SAZONES = {
  desayuno: [
    { id: 'hogao', nombre: 'Hogao', como: 'Sofríe tomate y cebolla larga picados 5 min antes de los huevos.', compra: ['cebolla larga'] },
    { id: 'curcuma', nombre: 'Cúrcuma y pimienta', como: 'Una pizca de cúrcuma y de pimienta en los huevos al batirlos.', compra: ['cúrcuma', 'pimienta'] },
    { id: 'oregano', nombre: 'Orégano y ajo', como: 'Medio diente de ajo picado y orégano seco en la sartén, 30 s antes de la verdura.', compra: ['ajo', 'orégano'] },
    { id: 'cilantro', nombre: 'Cilantro y limón', como: 'Cilantro picado encima y unas gotas de limón al servir.', compra: ['cilantro', 'limón'] },
    { id: 'tomillo', nombre: 'Tomillo y cebolla', como: 'Cebolla en tiras con tomillo, a fuego bajo hasta que esté blanda.', compra: ['tomillo'] },
  ],
  almuerzo: [
    { id: 'comino', nombre: 'Comino y ajo', como: 'Ajo y comino en el aceite 30 s antes de la legumbre o la carne; ayuda con los gases.', compra: ['comino', 'ajo'] },
    { id: 'limon', nombre: 'Limón y cilantro', como: 'Ralladura y jugo de limón con cilantro picado sobre el pescado o el pollo al servir.', compra: ['limón', 'cilantro'] },
    { id: 'achiote', nombre: 'Achiote y orégano', como: 'Una cucharadita de color (achiote) y orégano en el guiso: sabor de sudado casero.', compra: ['color (achiote)', 'orégano'] },
    { id: 'curcuma_jengibre', nombre: 'Cúrcuma y jengibre', como: 'Cúrcuma y jengibre rallado en el sofrito; suave y digestivo.', compra: ['cúrcuma', 'jengibre'] },
    { id: 'hogao', nombre: 'Hogao', como: 'Tomate y cebolla larga sofritos 10 min como salsa encima del plato.', compra: ['cebolla larga'] },
    { id: 'hierbas', nombre: 'Tomillo y laurel', como: 'Una hoja de laurel y tomillo en la olla mientras calienta; se retiran al servir.', compra: ['tomillo', 'laurel'] },
    { id: 'aji', nombre: 'Ají casero suave (opcional)', como: 'Tomate, cebolla, cilantro, limón y un poco de ají sin semillas, picados; cada quien se sirve.', compra: ['cilantro', 'limón', 'ají dulce'] },
  ],
  cena: [
    { id: 'canela', nombre: 'Canela', como: 'Una pizca de canela molida en el tazón o al calentar la avena.', compra: ['canela molida'] },
    { id: 'cacao', nombre: 'Cacao', como: 'Una cucharadita de cacao sin azúcar en la mezcla.', compra: ['cacao en polvo'] },
    { id: 'ralladura', nombre: 'Ralladura de naranja o limón', como: 'Ralla un poco de cáscara encima al servir.', compra: ['limón'] },
    { id: 'clavo', nombre: 'Canela y clavo', como: 'Calienta la leche con una astilla de canela y un clavo; cuela y mezcla.', compra: ['canela en astilla', 'clavo'] },
  ],
};

// Sazón de cada comida de cada día: rota sin repetir el del día anterior; cada comida arranca en
// un punto distinto de su lista para que no coincidan nombres el mismo día.
export function sazonDe(comida, iDia) {
  const lista = SAZONES[comida];
  if (!lista) return null;
  const desfase = { desayuno: 1, almuerzo: 0, cena: 2 }[comida] ?? 0;
  return lista[(iDia + desfase) % lista.length];
}

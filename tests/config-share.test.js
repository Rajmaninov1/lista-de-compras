import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarHogar } from '../public/js/core/household.js';
import { textoExportacion, leerTexto, PREFIJO, TODAS } from '../public/js/core/config-share.js';
import { semanaNueva, VERSION } from '../public/js/core/storage.js';
import { aplicarCambio, MENUS_ID } from '../public/js/core/menu.js';
import { importarTexto } from '../public/js/core/state.js';

const WID = '2026-12-28';
function estado() {
  const semana = semanaNueva(WID, 'economico');
  semana.dias.mar = aplicarCambio(semana.dias.mar, { comida: 'almuerzo', ranura: 'carbohidrato', opcion: 'quinua_arroz_integral' });
  semana.fijadas.mar = ['almuerzo.carbohidrato'];
  semana.compras = { huevos: 1 };
  return {
    config: {
      version: VERSION, menuInicial: 'economico', reparto: { desayuno: 0.25, almuerzo: 0.45, cena: 0.3 },
      personas: [
        { id: 'a', nombre: 'Julián', genero: 'H', kcal: 2000, suplementos: true },
        { id: 'b', nombre: 'Ñaña 👩', genero: 'M', kcal: 1400, suplementos: false },
      ],
    },
    prefs: { version: VERSION, bienvenidaVista: true, ocultarComprados: true, modoSuper: false, pesoPorciones: 'cocido' },
    semana,
  };
}

test('ida y vuelta: hogar, menú inicial, reparto, preferencias y menú de la semana', () => {
  const st = estado();
  const t = textoExportacion(st, 'Semana del 28 de dic. al 3 de ene.');
  assert.match(t, /^Menú y lista de compras · exportación/);
  assert.match(t, /Ñaña 👩 M 1\.400 kcal/);
  assert.match(t, /Martes\n• Desayuno: .+\n• Almuerzo: Quinua y arroz integral \(mitad y mitad\)/);
  assert.match(t, /Importar desde texto/);
  const r = leerTexto(t, WID);
  assert.ok(r.ok, r.error);
  assert.deepEqual(r.config.personas.map((p) => [p.nombre, p.genero, p.kcal, p.suplementos]), [['Julián', 'H', 2000, true], ['Ñaña 👩', 'M', 1400, false]]);
  assert.equal(r.config.menuInicial, 'economico');
  assert.deepEqual(r.config.reparto, st.config.reparto);
  assert.equal(r.prefs.pesoPorciones, 'cocido');
  assert.equal(r.prefs.ocultarComprados, true);
  assert.deepEqual(r.semana.dias, st.semana.dias);
  assert.deepEqual(r.semana.fijadas.mar, ['almuerzo.carbohidrato']);
  assert.equal(r.semana.menus, MENUS_ID);
  assert.deepEqual(r.semana.compras, {}, 'las casillas de la lista no viajan');
  assert.equal(r.semanaOtra, false);
  assert.deepEqual(r.resumenes, { menu: '1 elemento fijado', hogar: '2 personas: Julián (H, 2.000 kcal), Ñaña 👩 (M, 1.400 kcal)', ajustes: 'Económico · desayuno 25\u00a0%, almuerzo 45\u00a0%, cena 30\u00a0%', prefs: 'porciones en cocido · ocultar comprados' });
});

test('tolera texto alrededor, saltos de línea y espacios dentro del código', () => {
  const t = textoExportacion(estado(), 'Semana del 28 de dic. al 3 de ene.');
  const i = t.indexOf(PREFIJO) + PREFIJO.length;
  const codigo = t.slice(i);
  const partido = `[10:41] Julián: ${t.slice(0, i)}${codigo.slice(0, 50)}\n${codigo.slice(50, 120)} ${codigo.slice(120)}\n`;
  const r = leerTexto(partido, WID);
  assert.ok(r.ok, r.error);
  assert.equal(r.config.personas.length, 2);
});

test('otra semana: el menú se pone en la semana vigente; sin código o dañado: error claro', () => {
  const st = estado();
  const t = textoExportacion(st, 'Semana del 28 de dic. al 3 de ene.');
  const otra = leerTexto(t, '2027-01-04');
  assert.ok(otra.ok);
  assert.equal(otra.semanaOtra, true);
  assert.equal(otra.semanaOrigen, WID);
  assert.equal(otra.semana.weekId, '2027-01-04');
  assert.deepEqual(otra.semana.dias, st.semana.dias);
  assert.deepEqual(otra.semana.fijadas.mar, ['almuerzo.carbohidrato']);
  assert.match(leerTexto('hola', WID).error, /No se encontró/);
  assert.match(leerTexto(t.slice(0, -40), WID).error, /incompleto o dañado/);
  assert.match(leerTexto(`${PREFIJO}%%%`, WID).error, /incompleto o dañado/);
});

test('valida campo por campo: kcal fuera de rango, modo y reparto inválidos', () => {
  const malo = { v: 1, config: { personas: [{ id: 'x', nombre: 'X', genero: 'Z', kcal: 99999 }], menuInicial: 'pdf', reparto: { desayuno: 2 } }, prefs: { pesoPorciones: 'frito' } };
  const b64 = Buffer.from(JSON.stringify(malo)).toString('base64url');
  const r = leerTexto(`${PREFIJO}${b64}`, WID);
  assert.ok(r.ok);
  assert.ok(r.config.personas[0].kcal <= 3000 && ['H', 'M'].includes(r.config.personas[0].genero));
  assert.equal(r.config.menuInicial, 'variado');
  assert.deepEqual(r.config.reparto, { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 });
  assert.equal(r.prefs.pesoPorciones, 'crudo');
  assert.equal(r.semana, null);
});

test('importarTexto: aplica solo las partes elegidas y conserva las casillas de este dispositivo', () => {
  const origen = estado();
  const r = leerTexto(textoExportacion(origen, 'Semana'), '2027-01-04');
  const destino = { config: { version: VERSION, personas: [{ id: 'z', nombre: '', genero: 'H', kcal: 1900, suplementos: false }], menuInicial: 'variado', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 } },
    prefs: { version: VERSION, bienvenidaVista: false, ocultarComprados: false, modoSuper: true, pesoPorciones: 'crudo' }, semana: { ...semanaNueva('2027-01-04', 'variado'), compras: { leche: 1 } } };
  const todo = importarTexto(destino, r, TODAS);
  assert.equal(todo.config.personas.length, 2);
  assert.equal(todo.config.menuInicial, 'economico');
  assert.equal(todo.prefs.bienvenidaVista, true);
  assert.equal(todo.prefs.pesoPorciones, 'cocido');
  assert.equal(todo.semana.weekId, '2027-01-04');
  assert.deepEqual(todo.semana.dias, origen.semana.dias);
  assert.deepEqual(todo.semana.compras, { leche: 1 });
  const soloMenu = importarTexto(destino, r, { menu: true, hogar: false, ajustes: false, prefs: false });
  assert.equal(soloMenu.config, destino.config);
  assert.equal(soloMenu.prefs.modoSuper, true);
  assert.deepEqual(soloMenu.semana.fijadas.mar, ['almuerzo.carbohidrato']);
  const sinMenu = importarTexto(destino, r, { menu: false, hogar: true, ajustes: false, prefs: false });
  assert.equal(sinMenu.semana, destino.semana);
  assert.equal(sinMenu.config.menuInicial, 'variado');
  assert.equal(sinMenu.config.personas.length, 2);
});

test('la edad viaja en el texto y, si falta o no vale, es 19 a 50', () => {
  const st = estado();
  st.config.personas[0].edad = '71+';
  const r = leerTexto(textoExportacion(st, 'Semana'), '2027-01-04');
  assert.deepEqual(r.config.personas.map((p) => p.edad), ['71+', '19-50']);
  assert.ok(!validarHogar([{ genero: 'H', kcal: 1900, suplementos: false }])[0].revisar, 'los datos viejos no piden revisión');
});

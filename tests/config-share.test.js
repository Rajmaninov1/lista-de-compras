import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarHogar } from '../public/js/core/household.js';
import { textoExportacion, leerTexto, PREFIJO, PREFIJO_V1, TODAS } from '../public/js/core/config-share.js';
import { semanaNueva, VERSION } from '../public/js/core/storage.js';
import { aplicarCambio, MENUS_ID } from '../public/js/core/menu.js';
import { importarTexto } from '../public/js/core/state.js';

const WID = '2026-12-28';
function estado() {
  const semana = semanaNueva(WID, 'economico');
  semana.dias.mar = aplicarCambio(semana.dias.mar, { comida: 'almuerzo', ranura: 'carbohidrato', opcion: 'arroz_integral+quinua' });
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

test('ida y vuelta: hogar, menú inicial, reparto, preferencias y menú de la semana', async () => {
  const st = estado();
  const t = (await textoExportacion(st, 'Semana del 28 de dic. al 3 de ene.')).texto;
  assert.match(t, /^Menú y lista de compras · ajustes para otro dispositivo\nHogar de 2 personas · Económico · menú de la semana del 28 de dic\. al 3 de ene\.\n.*Ajustes → Importar.*\nLC2\.[A-Za-z0-9_-]+\.$/);
  assert.ok(t.length < 2000, `mensaje corto (${t.length} caracteres)`);
  const r = await leerTexto(t, WID);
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

test('tolera texto alrededor, saltos de línea y espacios dentro del código', async () => {
  const t = (await textoExportacion(estado(), 'Semana del 28 de dic. al 3 de ene.')).texto;
  const i = t.indexOf(PREFIJO) + PREFIJO.length;
  const codigo = t.slice(i);
  const partido = `[10:41] Julián: ${t.slice(0, i)}${codigo.slice(0, 50)}\n${codigo.slice(50, 120)} ${codigo.slice(120)}\n`;
  const r = await leerTexto(partido, WID);
  assert.ok(r.ok, r.error);
  assert.equal(r.config.personas.length, 2);
});

test('otra semana: el menú se pone en la semana vigente; sin código o dañado: error claro', async () => {
  const st = estado();
  const t = (await textoExportacion(st, 'Semana del 28 de dic. al 3 de ene.')).texto;
  const otra = await leerTexto(t, '2027-01-04');
  assert.ok(otra.ok);
  assert.equal(otra.semanaOtra, true);
  assert.equal(otra.semanaOrigen, WID);
  assert.equal(otra.semana.weekId, '2027-01-04');
  assert.deepEqual(otra.semana.dias, st.semana.dias);
  assert.deepEqual(otra.semana.fijadas.mar, ['almuerzo.carbohidrato']);
  assert.match((await leerTexto('hola', WID)).error, /No se encontró/);
  assert.match((await leerTexto(t.slice(0, -40), WID)).error, /incompleto o dañado/);
  assert.match((await leerTexto(`${PREFIJO}%%%`, WID)).error, /incompleto o dañado/);
});

test('valida campo por campo: kcal fuera de rango, modo y reparto inválidos', async () => {
  const malo = { v: 1, config: { personas: [{ id: 'x', nombre: 'X', genero: 'Z', kcal: 99999 }], menuInicial: 'pdf', reparto: { desayuno: 2 } }, prefs: { pesoPorciones: 'frito' } };
  const b64 = Buffer.from(JSON.stringify(malo)).toString('base64url');
  const r = await leerTexto(`${PREFIJO_V1}${b64}`, WID);
  assert.ok(r.ok);
  assert.ok(r.config.personas[0].kcal <= 3000 && ['H', 'M'].includes(r.config.personas[0].genero));
  assert.equal(r.config.menuInicial, 'variado');
  assert.deepEqual(r.config.reparto, { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 });
  assert.equal(r.prefs.pesoPorciones, 'crudo');
  assert.equal(r.semana, null);
});

test('importarTexto: aplica solo las partes elegidas y conserva las casillas de este dispositivo', async () => {
  const origen = estado();
  const r = await leerTexto((await textoExportacion(origen, 'Semana')).texto, '2027-01-04');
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

test('la edad viaja en el texto y, si falta o no vale, es 19 a 50', async () => {
  const st = estado();
  st.config.personas[0].edad = '71+';
  const r = await leerTexto((await textoExportacion(st, 'Semana')).texto, '2027-01-04');
  assert.deepEqual(r.config.personas.map((p) => p.edad), ['71+', '19-50']);
  assert.ok(!validarHogar([{ genero: 'H', kcal: 1900, suplementos: false }])[0].revisar, 'los datos viejos no piden revisión');
});

test('el código solo también sirve, y los códigos LC1 antiguos se siguen leyendo', async () => {
  const st = estado();
  const { codigo } = await textoExportacion(st, 'Semana');
  const r = await leerTexto(`  ${codigo}\n`, WID);
  assert.ok(r.ok, r.error);
  const viejo = `Texto de antes…\n${PREFIJO_V1}${Buffer.from(JSON.stringify({ v: 1, config: { personas: [{ id: 'x', nombre: 'Ana', genero: 'M', kcal: 1500 }] } })).toString('base64url')}`;
  const r1 = await leerTexto(viejo, WID);
  assert.ok(r1.ok, r1.error);
  assert.equal(r1.config.personas[0].nombre, 'Ana');
  assert.match((await leerTexto(codigo.slice(0, -1), WID)).error, /incompleto/, 'sin el punto final: cortado');
});

test('importar preferencias y ajustes: lo que trae el código se aplica; lo que no trae no se apaga', async () => {
  const W = '2026-W53';
  const base = { config: { version: VERSION, personas: validarHogar(null), menuInicial: 'variado', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 }, exclusiones: [], dosCompras: true },
    semana: semanaNueva(W, 'variado'), prefs: { version: VERSION, bienvenidaVista: true, ocultarComprados: false, modoSuper: false, listaPorTienda: true, detalles: true, pesoPorciones: 'crudo' } };
  const { texto } = await textoExportacion(base, 'Semana');
  const d = await leerTexto(texto, W);
  const otro = { ...base, config: { ...base.config, dosCompras: false }, prefs: { ...base.prefs, listaPorTienda: false, detalles: false } };
  const r = importarTexto(otro, d, TODAS);
  assert.equal(r.prefs.detalles, true);
  assert.equal(r.prefs.listaPorTienda, true);
  assert.equal(r.config.dosCompras, true);
  // Un código anterior (sin esas claves) no apaga lo que el dispositivo ya tenía.
  const viejo = { ...d, config: { ...d.config }, prefs: { pesoPorciones: 'cocido' } };
  delete viejo.config.dosCompras;
  const r2 = importarTexto(base, viejo, TODAS);
  assert.equal(r2.prefs.detalles, true);
  assert.equal(r2.prefs.listaPorTienda, true);
  assert.equal(r2.config.dosCompras, true);
  assert.equal(r2.prefs.pesoPorciones, 'cocido');
});

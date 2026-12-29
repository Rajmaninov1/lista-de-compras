import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textoConfig, leerTextoConfig, PREFIJO } from '../public/js/core/config-share.js';
import { semanaNueva, VERSION } from '../public/js/core/storage.js';
import { aplicarCambio, MENUS_ID } from '../public/js/core/menu.js';
import { importarConfig } from '../public/js/core/state.js';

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
  const t = textoConfig(st, 'Semana del 28 de dic. al 3 de ene.');
  assert.match(t, /^Configuración de Menú y lista de compras/);
  assert.match(t, /Ñaña 👩 M 1\.400 kcal/);
  assert.match(t, /Pegar configuración/);
  const r = leerTextoConfig(t, WID);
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
  assert.match(r.resumen, /2 personas · menú inicial Económico · reparto 25\/45\/30 % · menú de esta semana/);
});

test('tolera texto alrededor, saltos de línea y espacios dentro del código', () => {
  const t = textoConfig(estado(), 'Semana del 28 de dic. al 3 de ene.');
  const i = t.indexOf(PREFIJO) + PREFIJO.length;
  const codigo = t.slice(i);
  const partido = `[10:41] Julián: ${t.slice(0, i)}${codigo.slice(0, 50)}\n${codigo.slice(50, 120)} ${codigo.slice(120)}\n`;
  const r = leerTextoConfig(partido, WID);
  assert.ok(r.ok, r.error);
  assert.equal(r.config.personas.length, 2);
});

test('otra semana: aplica el resto y avisa; sin código o dañado: error claro', () => {
  const t = textoConfig(estado(), 'Semana del 28 de dic. al 3 de ene.');
  const otra = leerTextoConfig(t, '2027-01-04');
  assert.ok(otra.ok);
  assert.equal(otra.semana, null);
  assert.equal(otra.semanaOtra, true);
  assert.ok(!/menú de esta semana/.test(otra.resumen));
  assert.match(leerTextoConfig('hola', WID).error, /No se encontró/);
  assert.match(leerTextoConfig(t.slice(0, -40), WID).error, /incompleto o dañado/);
  assert.match(leerTextoConfig(`${PREFIJO}%%%`, WID).error, /incompleto o dañado/);
});

test('valida campo por campo: kcal fuera de rango, modo y reparto inválidos', () => {
  const malo = { v: 1, config: { personas: [{ id: 'x', nombre: 'X', genero: 'Z', kcal: 99999 }], menuInicial: 'pdf', reparto: { desayuno: 2 } }, prefs: { pesoPorciones: 'frito' } };
  const b64 = Buffer.from(JSON.stringify(malo)).toString('base64url');
  const r = leerTextoConfig(`${PREFIJO}${b64}`, WID);
  assert.ok(r.ok);
  assert.ok(r.config.personas[0].kcal <= 3000 && ['H', 'M'].includes(r.config.personas[0].genero));
  assert.equal(r.config.menuInicial, 'variado');
  assert.deepEqual(r.config.reparto, { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 });
  assert.equal(r.prefs.pesoPorciones, 'crudo');
  assert.equal(r.semana, null);
});

test('importarConfig: reemplaza hogar y menú, conserva las casillas de este dispositivo', () => {
  const origen = estado();
  const r = leerTextoConfig(textoConfig(origen, 'Semana'), WID);
  const destino = { config: { version: VERSION, personas: [{ id: 'z', nombre: '', genero: 'H', kcal: 1900, suplementos: false }], menuInicial: 'variado', reparto: { desayuno: 0.3, almuerzo: 0.4, cena: 0.3 } },
    prefs: { version: VERSION, bienvenidaVista: false, ocultarComprados: false, modoSuper: true, pesoPorciones: 'crudo' }, semana: { ...semanaNueva(WID, 'variado'), compras: { leche: 1 } } };
  const n = importarConfig(destino, r);
  assert.equal(n.config.personas.length, 2);
  assert.equal(n.config.menuInicial, 'economico');
  assert.equal(n.prefs.bienvenidaVista, true);
  assert.equal(n.prefs.pesoPorciones, 'cocido');
  assert.deepEqual(n.semana.dias, origen.semana.dias);
  assert.deepEqual(n.semana.compras, { leche: 1 });
  const sinSemana = importarConfig(destino, { ...r, semana: null });
  assert.equal(sinSemana.semana, destino.semana);
});

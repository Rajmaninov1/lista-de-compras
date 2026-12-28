// Prueba de humo en navegador real (§11). Solo local: usa el Playwright instalado
// globalmente (≥ 1.45, por page.clock); no se instala en el proyecto.
//   npm run smoke            → ejecuta los flujos y guarda capturas en screenshots/

import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { iniciar } from './serve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = join(ROOT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });
const req = createRequire(`${execSync('npm root -g').toString().trim()}/`);
const { chromium } = req('playwright');

const PUERTO = 8790;
const URL = `http://127.0.0.1:${PUERTO}/`;
const server = await iniciar(PUERTO);
const browser = await chromium.launch();
const errores = [];
let pasos = 0;
const paso = (t) => { pasos += 1; console.log(`✓ ${t}`); };

async function nuevaPagina(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errores.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
  // Jueves 10-dic-2026 12:00 (hora local del navegador)
  await page.clock.install({ time: new Date(2026, 11, 10, 12, 0, 0) });
  return { ctx, page };
}

const dialogo = (page) => page.locator('[role="dialog"]');
const chip = (page, nombre) => page.locator('[role="dialog"] .chip', { hasText: new RegExp(`^${nombre}`) }).first();

try {
  const { ctx, page } = await nuevaPagina();
  await page.goto(URL);

  // Bienvenida solo la primera vez
  await page.getByRole('heading', { name: '¿Quiénes comen en casa?' }).waitFor();
  assert.ok(await page.locator('#nav').isHidden());
  await page.screenshot({ path: join(SHOTS, 'bienvenida-390.png') });
  await page.getByRole('button', { name: 'Listo' }).click();
  await page.getByRole('heading', { name: 'Semana del 7 al 13 de dic.' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Semana del 7 al 13 de dic.' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: '¿Quiénes comen en casa?' }).count(), 0);
  paso('bienvenida aparece solo la primera vez');

  // ── Menú inicial variado (§14) ──────────────────────────────────────
  const textoDesayuno = async (corto) => {
    await page.getByRole('button', { name: new RegExp(`^${corto},`) }).click();
    return page.locator('.fila-comida', { hasText: 'Desayuno' }).locator('.fila-texto').textContent();
  };
  const frutas = new Set();
  for (const d of ['Lu', 'Ma', 'Mi']) frutas.add((await textoDesayuno(d)).split(' · ').pop());
  assert.ok(frutas.size >= 2, `frutas: ${[...frutas]}`);
  paso(`menú inicial variado: frutas distintas en días distintos (${[...frutas].join(', ')})`);

  // Panel: el menú variado de partida tiene como mucho una mejora de ≥ 2 puntos
  await page.locator('[data-fk="panel-toggle"]').click();
  await page.clock.runFor(1500);
  await page.locator('.panel-rotulo', { hasText: /Sin mejoras ahora|1 mejora posible/ }).waitFor({ timeout: 10000 });
  await page.locator('[data-fk="panel-toggle"]').click();
  paso('panel «Mejora tu semana»: el menú variado de partida tiene como mucho una mejora pendiente');

  // Optimizar dos días no repite la composición del almuerzo
  const almuerzoDe = async (corto) => {
    await page.getByRole('button', { name: new RegExp(`^${corto},`) }).click();
    return page.locator('.fila-comida', { hasText: 'Almuerzo' }).locator('.fila-texto').textContent();
  };
  for (const d of ['Lu', 'Ma']) {
    await page.getByRole('button', { name: new RegExp(`^${d},`) }).click();
    await page.locator('[data-fk="optimizar"]').click();
    await page.waitForTimeout(150);
    if (await dialogo(page).count()) await page.keyboard.press('Escape');
  }
  const almuerzos = [await almuerzoDe('Lu'), await almuerzoDe('Ma'), await almuerzoDe('Mi'), await almuerzoDe('Vi')];
  assert.equal(new Set(almuerzos).size, 4, `almuerzos repetidos: ${almuerzos.join(' | ')}`);
  paso('optimizar dos días no repite el almuerzo de otros días');

  // «Económico» + «Restablecer semana» dejan huevos con queso los 7 días; «Plan original» ya no está
  await page.locator('[data-fk="nav-ajustes"]').click();
  assert.equal(await page.locator('[data-fk="modo-original"]').count(), 0, 'sin «Plan original»');
  await page.locator('[data-fk="modo-economico"]').click();
  await page.locator('.aviso', { hasText: 'Se aplicará en la próxima semana' }).waitFor();
  assert.ok(await page.locator('.aviso button', { hasText: 'Aplicar a esta semana' }).count());
  assert.ok(await page.locator('[data-fk="aplicar-menu"]').isVisible(), 'botón permanente');
  await page.locator('[data-fk="rest-semana"]').click();
  await page.locator('[data-fk="nav-menu"]').click();
  for (const d of ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do']) assert.match(await textoDesayuno(d), /Huevos y queso campesino/, d);
  paso('«Económico» y «Restablecer semana» dejan huevos con queso los 7 días (sin «Plan original»)');
  // Panel con el menú económico: tarjeta verificada (miércoles, complemento → bebida proteica)
  await page.locator('[data-fk="panel-toggle"]').click();
  await page.clock.runFor(1500);
  await page.locator('.mejora').first().waitFor({ timeout: 10000 });
  assert.match(await page.locator('.mejora').first().textContent(), /Miércoles.*Complemento.*Bebida proteica/);
  await page.locator('.mejora button', { hasText: 'Aplicar' }).first().click();
  await page.locator('.aviso', { hasText: 'Nota del día' }).waitFor();
  await page.locator('[data-fk="panel-toggle"]').click();
  paso('panel «Mejora tu semana» aplica la tarjeta verificada');
  // Vuelta al menú variado para el resto de flujos (el martes desayuna guayaba)
  await page.locator('[data-fk="nav-ajustes"]').click();
  await page.locator('[data-fk="modo-variado"]').click();
  await page.locator('[data-fk="rest-semana"]').click();
  await page.locator('[data-fk="nav-menu"]').click();

  // Hoy = jueves (la app abrió en él; se vuelve a él tras recorrer los días)
  await page.getByRole('button', { name: /^Ju, jueves/ }).click();
  assert.equal(await page.locator('.dia-btn[aria-pressed="true"]').getAttribute('aria-label'), 'Ju, jueves, hoy, nota A');
  await page.screenshot({ path: join(SHOTS, 'menu-390-claro.png') });

  // Flujo T5: martes, desayuno (guayaba) → naranja + champiñón
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  await page.locator('.fila-comida', { hasText: 'Desayuno' }).click();
  await dialogo(page).waitFor();
  const deshacerHoja = page.locator('[role="dialog"] [data-fk="deshacer-hoja"]');
  assert.ok(await deshacerHoja.isDisabled(), 'deshacer del editor deshabilitado al abrir');
  await chip(page, 'Naranja').click();
  await page.locator('[role="dialog"] .aviso', { hasText: 'Nota del día' }).waitFor();
  await chip(page, 'Champiñón').click();
  assert.equal(await chip(page, 'Champiñón').getAttribute('aria-pressed'), 'true');
  assert.ok(await deshacerHoja.isEnabled());
  await page.screenshot({ path: join(SHOTS, 'editor-desayuno-390.png') });
  paso('editor: elegir naranja y champiñón, aviso dentro del diálogo');

  // Ctrl+Z dentro del editor solo deshace lo hecho desde que se abrió
  await page.keyboard.press('Control+z');
  assert.equal(await chip(page, 'Champiñón').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z'); // no hay más en el alcance del editor
  assert.equal(await chip(page, 'Guayaba').getAttribute('aria-pressed'), 'true');
  assert.ok(await deshacerHoja.isDisabled());
  await chip(page, 'Naranja').click();
  await chip(page, 'Champiñón').click();
  paso('Ctrl+Z en el editor respeta su alcance');

  // Teclado: las flechas solo mueven el foco
  const grupoFruta = page.locator('[role="dialog"] section.ranura', { hasText: 'Fruta' }).locator('.chips').first();
  await grupoFruta.locator('[tabindex="0"]').focus();
  const antes = await grupoFruta.locator('[aria-pressed="true"]').textContent();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.equal(await grupoFruta.locator('[aria-pressed="true"]').textContent(), antes);
  paso('teclado: flechas mueven el foco sin elegir');

  // Esc cierra y el foco vuelve a la fila
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.fk), 'fila-mar-desayuno');
  const compat = await page.locator('.compatibles').textContent();
  assert.match(compat, /almuerzos? compatibles?|Ningún otro/);
  paso(`Esc cierra el editor y devuelve el foco · ${compat}`);

  // «Atrás» del navegador cierra el editor sin salir del sitio
  await page.locator('.fila-comida', { hasText: 'Cena' }).click();
  await dialogo(page).waitFor();
  await page.goBack();
  await dialogo(page).waitFor({ state: 'detached' });
  assert.equal(page.url(), URL);
  paso('«Atrás» cierra el editor sin salir del sitio');

  // Editor del almuerzo: ranuras visibles sin pasar por la lista de platos
  await page.locator('.fila-comida', { hasText: 'Almuerzo' }).click();
  await dialogo(page).waitFor();
  assert.equal(await page.locator('[role="dialog"] .selector-platos').count(), 0);
  const primeraRanura = page.locator('[role="dialog"] section.ranura').first();
  assert.ok(await primeraRanura.isVisible());
  const box = await primeraRanura.boundingBox();
  assert.ok(box && box.y < 844, 'la primera ranura se ve sin desplazarse');
  await page.screenshot({ path: join(SHOTS, 'editor-almuerzo-390.png') });
  await page.keyboard.press('Escape');
  paso('editor del almuerzo: selector plegado y ranuras a la vista');

  // Optimizar día y deshacer
  await page.getByRole('button', { name: /^Mi, miércoles/ }).click();
  const notaAntes = await page.locator('[data-fk="insignia-dia"]').textContent();
  await page.locator('[data-fk="optimizar"]').click();
  await page.getByRole('heading', { name: 'Optimizar miércoles' }).waitFor();
  const notaDespues = await page.locator('[data-fk="insignia-dia"]').textContent();
  assert.notEqual(notaAntes, notaDespues);
  await page.locator('[role="dialog"] button', { hasText: 'Deshacer' }).click();
  await page.locator('[role="dialog"] button', { hasText: 'Cambios deshechos' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-fk="insignia-dia"]').textContent(), notaAntes);
  paso('«Optimizar día» cambia la nota y «Deshacer» la restaura');

  // Lista: champiñón presente; marcar el último ítem tras desplazarse; Deshacer visible
  await page.locator('[data-fk="nav-lista"]').click();
  await page.getByRole('heading', { name: 'Lista de compras' }).waitFor();
  assert.ok(await page.locator('.item-nombre', { hasText: 'Champiñón' }).count());
  const ultimo = page.locator('.item input[type="checkbox"]').last();
  await ultimo.scrollIntoViewIfNeeded();
  await ultimo.check();
  const und = page.locator('.btn-deshacer.en-franja');
  const ub = await und.boundingBox();
  assert.ok(ub && ub.y >= 0 && ub.y < 844 && await und.isEnabled(), '«Deshacer» visible sin volver arriba');
  await page.screenshot({ path: join(SHOTS, 'lista-390-claro.png') });
  paso('lista: marcar al final y «Deshacer» a la vista');

  // Compartir: ruta de respaldo (sin navigator.share)
  await page.evaluate(() => { try { delete Navigator.prototype.share; } catch { /* */ } });
  await page.locator('[data-fk="compartir"]').scrollIntoViewIfNeeded();
  await page.locator('[data-fk="compartir"]').click();
  await Promise.race([
    page.locator('.aviso', { hasText: 'Lista copiada' }).waitFor({ timeout: 4000 }),
    page.getByRole('heading', { name: 'Copia el texto' }).waitFor({ timeout: 4000 }),
  ]);
  if (await dialogo(page).count()) await page.keyboard.press('Escape');
  paso('«Compartir» visible y con ruta de respaldo');

  // Ocultar comprados y modo supermercado
  await page.locator('[data-fk="ocultar"]').check();
  assert.ok(await page.locator('.item.marcado').first().isHidden());
  await page.locator('[data-fk="ocultar"]').uncheck();
  await page.locator('[data-fk="menu-lista"]').click();
  await page.locator('[role="dialog"] button', { hasText: 'Modo supermercado' }).click();
  await page.waitForTimeout(100);
  assert.ok(await page.locator('#nav').isHidden());
  assert.ok(await page.locator('[data-fk="salir-super"]').isVisible());
  await page.screenshot({ path: join(SHOTS, 'super-390.png') });
  await page.locator('[data-fk="salir-super"]').click();
  assert.ok(await page.locator('#nav').isVisible());
  paso('«Ocultar comprados» y modo supermercado funcionan');

  // Persistencia tras recargar
  await page.reload();
  await page.locator('[data-fk="nav-menu"]').click();
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), /Naranja/);
  paso('persistencia tras recargar');

  // Ajustes: kcal con separador de miles
  await page.locator('[data-fk="nav-ajustes"]').click();
  const kcal = page.locator('.kcal-input').first();
  await kcal.fill('2.100');
  await kcal.press('Tab');
  assert.equal(await page.locator('.kcal-input').first().inputValue(), '2.100');
  paso('ajustes: «2.100» se interpreta como 2100');

  // Reinicio del lunes 03:00
  await page.locator('[data-fk="nav-menu"]').click();
  // jueves 12:00 → lunes 11:00; fastForward dispara una vez el intervalo de 60 s ya vencido.
  await page.clock.fastForward(95 * 3600 * 1000);
  await page.locator('.aviso', { hasText: 'Nueva semana' }).waitFor({ timeout: 5000 });
  await page.getByRole('heading', { name: 'Semana del 14 al 20 de dic.' }).waitFor();
  await page.getByRole('button', { name: /^Lu, lunes/ }).click();
  // Semana nueva con el menú variado: el lunes desayuna mora
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), /Mora/);
  // El martes conserva lo que se fijó en el editor (naranja y champiñón)
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), /Champiñón.*Naranja/);
  assert.equal(await page.locator('.kcal-input').count(), 0);
  paso('el lunes 03:00 reinicia el menú, conserva el hogar y los elementos fijados');
  await ctx.close();

  // Móvil táctil: la hoja no se cierra con un «Atrás» espurio ni con un toque fantasma en el fondo
  {
    const { ctx: cm, page: pm } = await nuevaPagina({ hasTouch: true, isMobile: true });
    await pm.goto(URL);
    await pm.getByRole('button', { name: 'Listo' }).tap();
    await pm.locator('.fila-comida', { hasText: 'Desayuno' }).tap();
    await dialogo(pm).waitFor();
    // popstate espurio (mismo estado de la hoja) justo al abrir
    await pm.evaluate(() => window.dispatchEvent(new PopStateEvent('popstate', { state: history.state })));
    // toque fantasma en el fondo dentro del primer medio segundo
    await pm.evaluate(() => document.querySelector('.hoja-fondo').click());
    await pm.waitForTimeout(150);
    assert.equal(await dialogo(pm).count(), 1, 'la hoja sigue abierta');
    // un «Atrás» real sí la cierra
    await pm.goBack();
    await dialogo(pm).waitFor({ state: 'detached' });
    await cm.close();
    paso('móvil: la hoja resiste un «Atrás» espurio y un toque fantasma; «Atrás» real la cierra');
  }

  // Capturas: escritorio y modo oscuro
  for (const [nombre, opts] of [
    ['menu-1280-claro', { viewport: { width: 1280, height: 860 } }],
    ['menu-1280-oscuro', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }],
    ['menu-390-oscuro', { colorScheme: 'dark' }],
  ]) {
    const { ctx: c2, page: p2 } = await nuevaPagina(opts);
    await p2.goto(URL);
    await p2.getByRole('button', { name: 'Listo' }).click();
    await p2.getByRole('heading', { name: /Semana del/ }).waitFor();
    await p2.screenshot({ path: join(SHOTS, `${nombre}.png`) });
    if (nombre === 'menu-1280-claro') {
      await p2.locator('.fila-comida', { hasText: 'Cena' }).click();
      await p2.locator('[role="dialog"]').waitFor();
      await p2.screenshot({ path: join(SHOTS, 'editor-1280-claro.png') });
    }
    await c2.close();
  }
  paso('capturas a 390 y 1.280 px, claro y oscuro, sin errores');

  assert.deepEqual(errores, [], `errores de consola o CSP:\n${errores.join('\n')}`);
  console.log(`\nPrueba de humo OK: ${pasos} pasos. Capturas en ${SHOTS}`);
} catch (e) {
  console.error('\nFALLO en la prueba de humo:', e.message);
  if (errores.length) console.error('Errores de consola:\n', errores.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}

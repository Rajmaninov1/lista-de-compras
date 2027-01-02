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
import { semanaInicial, aplicarCambio, nombreOpcion, DIA_NOMBRE, rotacionDe } from '../../public/js/core/menu.js';
import { vispera, textoVispera } from '../../public/js/core/preparacion.js';
import { panelSemana, optimizarDia } from '../../public/js/core/recommend.js';
import { estadosComida, OK } from '../../public/js/core/compat.js';
import { mostrar, valorNotaDia } from '../../public/js/core/score.js';
import { HOGAR_POR_DEFECTO, enCasa } from '../../public/js/core/household.js';
import { nutrientesDia } from '../../public/js/core/nutrition.js';
import { escalasEnvase } from '../../public/js/core/envases.js';
import { FOOD } from '../../public/js/data/foods.js';
import { ITEM, PRODUCTOS, enlaceProducto } from '../../public/js/data/purchase.js';
import { destino } from '../escenario.mjs';

// Lo esperado se calcula con los mismos módulos, porque los menús por precio se regeneran cada semana.
const HG = HOGAR_POR_DEFECTO;
// Las páginas abren el 10 de diciembre de 2026 (semana del 7): el menú inicial con la rotación de esa semana.
const VAR = semanaInicial('variado', rotacionDe('2026-12-07'));
const ECO = semanaInicial('economico', rotacionDe('2026-12-07'));
const nomD = (day, ranura, id) => nombreOpcion('desayuno', day, ranura, id);
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Martes: una fruta y una verdura del desayuno distintas de las del menú que dejan el día válido.
const okDe = (day, ranura) => Object.entries(estadosComida(day, 'mar', HG, 'desayuno')[ranura]).filter(([, e]) => e === OK).map(([o]) => o);
const MAR = VAR.mar;
// La fruta también admite mezcla: FRUTA0 es el chip de un componente del menú; tocar frutaId la cambia.
const FRUTA0 = nomD(MAR, 'fruta', MAR.desayuno.fruta.split('+')[0]);
const frutaId = okDe(MAR, 'fruta')[0];
const MAR1 = aplicarCambio(MAR, { comida: 'desayuno', ranura: 'fruta', opcion: destino(MAR, 'desayuno', 'fruta', frutaId) });
const FRUTA_SEL = nomD(MAR1, 'fruta', MAR1.desayuno.fruta); // nombre de la fruta resultante
// La verdura admite mezcla: se marca un componente que no está (la selección pasa a incluirlo) o, si la
// mezcla ya está completa, se desmarca uno.
const enMezcla = (o) => MAR1.desayuno.verdura.split('+').includes(o);
const okVerdura = okDe(MAR1, 'verdura').filter((o) => !/\(/.test(nomD(MAR1, 'verdura', o)));
const verduraId = okVerdura.find((o) => !enMezcla(o)) ?? okVerdura[0];
const MARCA = enMezcla(verduraId) ? 'false' : 'true'; // aria-pressed del componente tras tocarlo
const FRUTA = nomD(MAR, 'fruta', frutaId); // chip del componente
const VERDURA = nomD(MAR1, 'verdura', verduraId); // chip del componente
const VERDURA_DEST = destino(MAR1, 'desayuno', 'verdura', verduraId);
const VERDURA_SEL = nomD(MAR1, 'verdura', VERDURA_DEST); // nombre de la selección resultante
const ITEM_VERDURA = MARCA === 'true' && FOOD[verduraId] && !FOOD[verduraId].compra.partes ? ITEM[FOOD[verduraId].compra.item]?.nombre : null;
const N_PANEL_VAR = panelSemana(VAR, HG).tarjetas.length;
const CARTA_ECO = panelSemana(ECO, HG).tarjetas[0] ?? null;
// Un día y una opción peor (queda fijada al elegirla) que «Optimizar» compensa cambiando
// la nota mostrada. Se evita el martes, que el flujo del editor ya cambió.
const CORTO = { lun: 'Lu', mar: 'Ma', mie: 'Mi', jue: 'Ju', vie: 'Vi', sab: 'Sa', dom: 'Do' };
// La semana en ese momento: la variada con el martes ya cambiado (fruta y verdura del flujo del editor).
const SEMANA_PEOR = { ...VAR, mar: aplicarCambio(MAR1, { comida: 'desayuno', ranura: 'verdura', opcion: VERDURA_DEST }) };
const PEOR = (() => {
  for (const dia of ['mie', 'jue', 'vie', 'sab', 'dom', 'lun']) {
    const base = VAR[dia];
    for (const comida of ['desayuno', 'cena', 'almuerzo']) {
      const est = estadosComida(base, dia, HG, comida);
      for (const [ranura, ops] of Object.entries(est)) {
        if (ranura === 'plato') continue;
        for (const [o, e] of Object.entries(ops)) {
          const nombre = nombreOpcion(comida, base, ranura, o);
          if (e !== OK || /\(/.test(nombre)) continue;
          const x = aplicarCambio(base, { comida, ranura, opcion: destino(base, comida, ranura, o) });
          const r = optimizarDia(x, dia, HG, [`${comida}.${ranura}`], { ...SEMANA_PEOR, [dia]: x });
          if (r.cambios.length && mostrar(valorNotaDia(r.day, dia, HG)).numero !== mostrar(valorNotaDia(x, dia, HG)).numero) {
            return { dia, comida, nombre };
          }
        }
      }
    }
  }
  return null;
})();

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

async function nuevaPagina(opts = {}, hora = new Date(2026, 11, 10, 12, 0, 0)) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy/i.test(m.text())) errores.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
  // Jueves 10-dic-2026 12:00 (hora local del navegador)
  await page.clock.install({ time: hora });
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
  assert.ok(!(await page.locator('.vista-bienvenida').textContent()).includes('kcal'), 'la bienvenida no muestra calorías');
  await page.getByRole('button', { name: 'Ver el menú' }).click();
  await page.getByRole('heading', { name: 'Semana del 7 al 13 de dic.' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Semana del 7 al 13 de dic.' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: '¿Quiénes comen en casa?' }).count(), 0);
  paso('bienvenida aparece solo la primera vez');

  // Vista sencilla (la de la primera visita): menú sin rótulos, nota en palabras y porciones en medidas de cocina.
  {
    assert.equal(await page.locator('.tarjeta-dia .fila-etiqueta').filter({ visible: true }).count(), 0, 'sin rótulos');
    assert.match(await page.locator('[data-fk="insignia-semana"]').textContent(), /[A-E][^A-Za-z]*\d/, 'la nota sigue en letra y puntaje');
    // La nota también en palabras, bajo las acciones del día.
    // La nota en palabras solo cuando el día tiene algo que mejorar (en A la insignia basta).
    const palabras = page.locator('[data-fk="nota-palabras"]');
    if (await palabras.count()) assert.match(await palabras.textContent(), /^(Bien, pero s|S)e puede mejorar/);
    else assert.match(await page.locator('[data-fk="insignia-dia"]').textContent(), /A/);
    // Nutrientes en cifras (plegados) para cada persona en la hoja de la nota.
    await page.locator('[data-fk="insignia-dia"]').click();
    // Si todos cumplen, «Por persona» va plegado en «Ver por persona».
    if (await dialogo(page).locator('[data-fk="det-por-persona"]').count()) {
      assert.equal(await dialogo(page).locator('[data-fk="nutrientes-0"]').isVisible(), false);
      await dialogo(page).locator('[data-fk="det-por-persona"] > summary').click();
    }
    await dialogo(page).locator('[data-fk="nutrientes-0"]').click();
    const filasNutr = await dialogo(page).locator('.det-persona').first().locator('.tabla-nutrientes tbody th[scope="row"]').allTextContents();
    for (const n of ['Energía', 'Proteína', 'Fibra', 'Hierro', 'Calcio', 'Vitamina C', 'Folato', 'Sodio']) assert.ok(filasNutr.includes(n), `falta ${n} en la tabla: ${filasNutr.join(', ')}`);
    // Con todos en orden, «Nada por mejorar» va una sola vez.
    assert.ok(await dialogo(page).getByText('Nada por mejorar').count() <= 1, '«Nada por mejorar» repetido');
    assert.equal(await dialogo(page).locator('.texto-info').count(), 1, 'un solo párrafo al pie');
    assert.equal(await dialogo(page).locator('.texto-info').isVisible(), false, 'el método va plegado en «Cómo se calcula»');
    if (await dialogo(page).locator('[data-fk="det-por-persona"]').count()) assert.match(await dialogo(page).locator('[data-fk="det-por-persona"] > summary').innerText(), /personas, todos cumplen\)$/);
    await page.keyboard.press('Escape');
    await dialogo(page).waitFor({ state: 'detached' });
    await page.getByRole('button', { name: /^Lu,/ }).click();
    await page.locator('[data-fk="porciones-dia"]').click();
    await dialogo(page).locator('.porc-cocinar .porc-tarjeta-tipo', { hasText: /Para (cocinar|preparar)/ }).waitFor();
    assert.ok(await dialogo(page).locator('.porc-plato').count() >= 1, 'platos para servir');
    // «En crudo» y «cocido» van juntos: solo cuando algo de la comida cambia de peso al cocinarse.
    for (const c of ['Desayuno', 'Cena']) {
      await dialogo(page).locator('.porciones-comidas .segmento', { hasText: c }).click();
      const tipos = (await dialogo(page).locator('.porc-tarjeta-tipo').allInnerTexts()).join(' | ');
      assert.equal(/en crudo/.test(tipos), /· cocido/.test(tipos), `${c}: ${tipos}`);
    }
    await dialogo(page).locator('.porciones-comidas .segmento', { hasText: 'Almuerzo' }).click();
    assert.ok(await page.locator('.porciones-contenido .porc-cant').filter({ hasText: /taza|cda|cdta|palma|unidad|tajada|puñado/ }).count() > 5, 'medidas de cocina');
    const conGramos = await page.evaluate(() => [...document.querySelectorAll('.porciones-contenido .porc-cant')].filter((e) => /\d (g|ml)$/.test(e.firstChild?.textContent ?? '')).map((e) => e.closest('li').textContent));
    assert.equal(conGramos.length, 0, `sin gramos a la vista: ${conGramos.join(' | ')}`);
    // El aceite va en la preparación: solo en «Para cocinar», no en el plato de cada persona.
    if (await page.locator('.porc-cocinar .porc-alimento', { hasText: 'Aceite' }).count()) {
      assert.equal(await page.locator('.porc-plato .porc-alimento', { hasText: 'Aceite' }).count(), 0, 'sin aceite por plato');
      await page.locator('.porc-cocinar .porc-tarjeta-pie', { hasText: 'va en la preparación' }).waitFor({ state: 'attached' });
    }
    // Fila de nombres (teléfono): tocar uno lleva a su tarjeta y queda marcado.
    await page.locator('[data-fk="porc-ir-1"]').click();
    await page.locator('[data-fk="porc-ir-1"][aria-current="true"]').waitFor();
    assert.ok(await page.locator('.porc-servir').evaluate((e) => e.scrollLeft > 0), 'la fila se desliza hasta la tarjeta');
    await page.locator('.porc-plato .porc-cant').first().click();
    await page.locator('.porciones-contenido.mostrar-gramos').waitFor();
    await page.screenshot({ path: join(SHOTS, 'porciones-sencilla-390.png') });
    // Hogar sin nombres: «Poner nombres» abre los campos ahí mismo (y se puede cancelar).
    if (await page.locator('[data-fk="porciones-nombres"]').count()) {
      await page.locator('[data-fk="poner-nombres"]').click();
      await page.locator('[data-fk="nombre-porc-1"]').waitFor();
      assert.ok(await page.locator('[data-fk="nombre-porc-1"]').evaluate((e) => e === document.activeElement));
      await page.locator('[data-fk="cancelar-nombres"]').click();
      await page.locator('[data-fk="poner-nombres"]').waitFor();
    }
    // «Gramos» pasa a la vista con detalles (y se recuerda): el resto de la prueba la usa.
    await page.locator('[data-fk="porciones-gramos"]').click();
    await page.locator('.porciones-contenido.con-gramos').waitFor();
    assert.equal(await page.locator('[data-fk="porciones-gramos"]').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('Escape');
    await dialogo(page).waitFor({ state: 'detached' });
  }
  paso('vista sencilla: menú sin rótulos, nota en palabras, «Para cocinar» y «Para servir» en medidas de cocina');

  // Tarjeta del día: «Cambiar» en cada comida, «Para mañana» con la víspera del martes, «Optimizar» secundario en A
  // y sin mostrarse con 100 (no hay nada que mejorar).
  await page.getByRole('button', { name: /^Lu,/ }).click();
  assert.equal(await page.locator('.tarjeta-dia .fila-editar').count(), 3);
  const prepMar = textoVispera(vispera(VAR.mar, 'mar', HG));
  if (prepMar.length) assert.deepEqual(await page.locator('[data-fk="para-manana"] li').allTextContents(), prepMar);
  const notaLun = mostrar(valorNotaDia(VAR.lun, 'lun', HG));
  if (notaLun.letra === 'A') assert.equal(await page.locator('[data-fk="optimizar"]').count(), 0, 'en A «Optimizar» va en «Más acciones del día»');
  if (notaLun.letra === 'A') assert.ok((await page.locator('[data-fk="porciones-dia"]').getAttribute('class')).includes('btn-primario'));
  // En el teléfono la tarjeta no repite el título del día con flechas: la insignia dice el día.
  assert.ok(await page.locator('[data-fk="dia-ant"]').isHidden());
  assert.match(await page.locator('[data-fk="insignia-dia"]').innerText(), /Lunes/);
  await page.getByRole('button', { name: /^Do,/ }).click();
  assert.equal(await page.locator('[data-fk="para-manana"]').count(), 0, 'el domingo no hay «mañana» en la semana');
  paso(`tarjeta del día: «Cambiar» en cada comida y «Para mañana» (${prepMar.join('; ') || 'nada'})`);

  // Porciones: energía por comida y total del día, con la misma cuenta del motor
  await page.getByRole('button', { name: /^Lu,/ }).click();
  await page.locator('[data-fk="porciones-dia"]').click();
  // Una comida a la vez, en gramos: «Para cocinar» y una tarjeta por persona con su energía.
  for (const c of ['desayuno', 'almuerzo', 'cena']) {
    await dialogo(page).locator(`[data-fk="porc-comida-${c}"]`).click();
    const comen = HG.filter((p) => enCasa(p, 'lun', c)).length;
    // Quienes comen lo mismo comparten tarjeta («Persona 1 y Persona 2»): una energía por plato distinto.
    const platos = await dialogo(page).locator('.porc-servir .porc-energia').count();
    assert.ok(platos >= 1 && platos <= comen, `energía de ${c}: ${platos} platos para ${comen}`);
    assert.ok(await dialogo(page).locator('.porc-cocinar .porc-fila').count() > 2, `alimentos de ${c}`);
  }
  // «Total»: una tarjeta por persona con las kcal de cada comida, el día y la creatina de quien la usa.
  await dialogo(page).locator('[data-fk="porc-comida-total"]').click();
  await dialogo(page).getByRole('heading', { name: 'Energía del día' }).waitFor();
  assert.equal(await dialogo(page).locator('.porc-tarjeta').count(), HG.length);
  const kcalLun = Math.round(nutrientesDia(VAR.lun, 'lun', HG[0], escalasEnvase(VAR.lun, 'lun', HG)).kcal).toLocaleString('es-CO');
  const celdaTotal = await dialogo(page).locator('.porc-tarjeta').first().locator('.porc-total .porc-cant').textContent();
  assert.ok(celdaTotal.startsWith(`${kcalLun} kcal`), `total del día: ${celdaTotal} (esperado ${kcalLun} kcal)`);
  const creatina = await dialogo(page).locator('.porc-tarjeta').evaluateAll((ts) => ts.map((t) => t.querySelector('.porc-sup .porc-cant')?.textContent ?? '—'));
  assert.deepEqual(creatina, HG.map((p) => (p.suplementos ? '3 g' : '—')));
  await dialogo(page).locator('.porc-tarjeta').last().scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(SHOTS, 'porciones-energia-390.png') });
  paso(`porciones: energía de cada comida, creatina y total del día (${kcalLun} kcal para la persona 1 el lunes)`);

  // Compartir por WhatsApp: desde la tabla abre con el día; «Toda la semana» lleva los 7 días.
  await dialogo(page).locator('[data-fk="porciones-compartir"]').click();
  await dialogo(page).getByRole('heading', { name: 'Compartir el menú' }).waitFor();
  const textoWa = async () => decodeURIComponent((await dialogo(page).locator('[data-fk="compartir-whatsapp"]').getAttribute('href')).replace('https://wa.me/?text=', ''));
  const soloLunes = await textoWa();
  assert.match(soloLunes, /^\*MENÚ Y PORCIONES\*\nSemana del /);
  assert.ok(soloLunes.includes('*LUNES*') && !soloLunes.includes('*MARTES*'), 'solo el lunes');
  assert.match(soloLunes, /peso cocido/);
  // Para quien cocina: el total de cada comida, sin calorías.
  assert.ok(!/kcal/.test(soloLunes), 'sin calorías en el texto');
  assert.match(soloLunes, /\*Para preparar, todo junto \(\d\):\*/);
  // El hogar de ejemplo no trae creatina: el texto no la nombra (con creatina, va su dosis).
  if (HG.some((p) => p.suplementos)) assert.match(soloLunes, /💊 Creatina: 3 g al día/); else assert.ok(!soloLunes.includes('Creatina'));
  await dialogo(page).locator('[data-fk="compartir-semana"]').click();
  // La semana, por defecto solo con los platos: corta (una línea por comida).
  const platosWa = await textoWa();
  assert.match(platosWa, /^\*MENÚ DE LA SEMANA\*\n/);
  assert.equal((platosWa.match(/^\*(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)\*$/gm) || []).length, 7, 'los 7 días, solo platos');
  assert.ok(platosWa.split('\n').length < 60, `corto: ${platosWa.split('\n').length} líneas`);
  await dialogo(page).locator('[data-fk="compartir-cantidades"]').check();
  const semanaWa = await textoWa();
  assert.equal((semanaWa.match(/^\*[A-ZÁÉÍÓÚ]+\*$/gm) || []).length, 7, 'los 7 días');
  assert.doesNotMatch(semanaWa, /Huevo: [^\n]*\d,5/, 'sin medios huevos');
  await dialogo(page).locator('[data-fk="compartir-cantidades"]').uncheck();
  // «Copiar texto» e «Imprimir…» lado a lado, bajo WhatsApp (antes Imprimir quedaba solo, cortado).
  const [bc, bi] = await Promise.all(['compartir-copiar', 'compartir-imprimir'].map((k) => dialogo(page).locator(`[data-fk="${k}"]`).boundingBox()));
  assert.ok(Math.abs(bc.y - bi.y) < 2, 'Copiar e Imprimir en la misma fila');
  await page.screenshot({ path: join(SHOTS, 'compartir-menu-390.png') });
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  await page.locator('[data-fk="compartir-menu"]').click();
  assert.equal(await dialogo(page).locator('[data-fk="compartir-semana"]').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  paso('compartir por WhatsApp: el día desde la tabla, la semana desde la cabecera (enlace wa.me con el texto)');

  // Imprimir: desde «Compartir» se elige qué imprimir; se arma #impresion (semana + 7 días) y se llama a print().
  await page.evaluate(() => { window.__impreso = 0; window.__printOriginal = window.print; window.print = () => { window.__impreso++; }; });
  await page.locator('[data-fk="compartir-menu"]').click();
  await dialogo(page).locator('[data-fk="compartir-imprimir"]').click();
  await dialogo(page).getByRole('heading', { name: 'Imprimir el menú' }).waitFor();
  assert.equal(await dialogo(page).locator('[data-fk="imp-alcance-porciones"]').getAttribute('aria-pressed'), 'true');
  // Con el informe para la nutricionista: hogar y una tabla de nutrientes por persona.
  await dialogo(page).locator('[data-fk="imp-informe"]').check();
  await dialogo(page).locator('[data-fk="imp-imprimir"]').click();
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__impreso), 1);
  assert.equal(await page.locator('#impresion .imp-informe .tabla-hogar tbody tr').count(), HG.length, 'una fila por persona en el informe');
  assert.equal(await page.locator('#impresion .imp-informe-persona .tabla-nutrientes').count(), HG.length, 'una tabla de nutrientes por persona');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  // La siguiente impresión, sin el informe (la opción se recuerda: se quita).
  await page.locator('[data-fk="compartir-menu"]').click();
  await dialogo(page).locator('[data-fk="compartir-imprimir"]').click();
  await dialogo(page).locator('[data-fk="imp-informe"]').uncheck();
  await dialogo(page).locator('[data-fk="imp-imprimir"]').click();
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#impresion .imp-informe').count(), 0);
  assert.equal(await page.locator('#impresion .imp-tabla-semana tbody tr:not(.imp-fila-vispera)').count(), 3, 'tres comidas en la tabla de la semana');
  assert.equal(await page.locator('#impresion .imp-fila-vispera').count(), 1, 'fila de la víspera');
  assert.equal(await page.locator('#impresion .imp-notas-caja').count(), 1);
  assert.ok(await page.locator('#impresion .imp-dia .col-todos').count() > 0, 'columna «Para todos» en las porciones');
  assert.equal(await page.locator('#impresion .imp-dia').count(), 7, 'porciones de los 7 días');
  assert.ok(!(await page.locator('#impresion').isVisible()), 'en pantalla no se ve');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.equal(await page.locator('#impresion').count(), 0);
  // Ctrl+P en el menú arma lo mismo (beforeprint) sin pasar por la hoja.
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  assert.equal(await page.locator('#impresion .imp-semana').count(), 1);
  await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.print = window.__printOriginal; });
  paso('imprimir el menú: semana en una hoja, porciones por día y, si se pide, el informe para la nutricionista; Ctrl+P imprime lo mismo');

  // ── Menú inicial variado (§14) ──────────────────────────────────────
  const textoDesayuno = async (corto) => {
    await page.getByRole('button', { name: new RegExp(`^${corto},`) }).click();
    // Las elecciones de la comida, por partes (la proteína primero), unidas con « · ».
    return (await page.locator('.fila-comida', { hasText: 'Desayuno' }).locator('.fila-valor').allTextContents()).join(' · ');
  };
  const frutas = new Set();
  for (const d of ['Lu', 'Ma', 'Mi']) frutas.add((await textoDesayuno(d)).split(/\s· /).pop());
  assert.ok(frutas.size >= 2, `frutas: ${[...frutas]}`);
  paso(`menú inicial variado: frutas distintas en días distintos (${[...frutas].join(', ')})`);

  // Panel: tantas mejoras de ≥ 2 puntos como calcula recommend.js para el menú variado; sin mejoras no se muestra
  await page.clock.runFor(1500);
  const rotulo = N_PANEL_VAR === 0 ? 'Sin mejoras ahora' : N_PANEL_VAR === 1 ? '1 mejora posible' : `${N_PANEL_VAR} mejoras posibles`;
  if (N_PANEL_VAR === 0) {
    await page.locator('.panel-mejoras').waitFor({ state: 'detached', timeout: 10000 });
  } else {
    await page.locator('[data-fk="panel-toggle"]').click();
    await page.locator('.panel-rotulo', { hasText: rotulo }).waitFor({ timeout: 10000 });
    await page.locator('[data-fk="panel-toggle"]').click();
  }
  paso(`panel «Mejora tu semana» con el menú variado: ${N_PANEL_VAR === 0 ? 'oculto (sin mejoras)' : rotulo}`);

  // Optimizar dos días no repite la composición del almuerzo
  const almuerzoDe = async (corto) => {
    await page.getByRole('button', { name: new RegExp(`^${corto},`) }).click();
    return page.locator('.fila-comida', { hasText: 'Almuerzo' }).locator('.fila-partes').textContent();
  };
  for (const d of ['Lu', 'Ma']) {
    await page.getByRole('button', { name: new RegExp(`^${d},`) }).click();
    // En A, «Optimizar» está en «Más acciones del día».
    if (!(await page.locator('[data-fk="optimizar"]').count())) await page.locator('[data-fk="acciones-dia"]').click();
    if (!(await page.locator('[data-fk="optimizar"]').count())) { await page.keyboard.press('Escape'); continue; }
    await page.locator('[data-fk="optimizar"]').click();
    await page.waitForTimeout(150);
    if (await dialogo(page).count()) await page.keyboard.press('Escape');
  }
  const almuerzos = [await almuerzoDe('Lu'), await almuerzoDe('Ma'), await almuerzoDe('Mi'), await almuerzoDe('Vi')];
  assert.equal(new Set(almuerzos).size, 4, `almuerzos repetidos: ${almuerzos.join(' | ')}`);
  paso('optimizar dos días no repite el almuerzo de otros días');

  // «Económico» + «Restablecer semana» dejan la fruta del desayuno del menú económico; «Plan original» ya no está
  await page.locator('[data-fk="nav-ajustes"]').click();
  assert.equal(await page.locator('[data-fk="modo-original"]').count(), 0, 'sin «Plan original»');
  assert.match(await page.locator('[data-fk="fila-menu"]').textContent(), /Variado/);
  await page.locator('[data-fk="fila-menu"]').click();
  await dialogo(page).waitFor();
  // Cada menú dice cuánto cuesta frente al elegido; la nota habla de «Fijar», como el botón del editor.
  await dialogo(page).locator('[data-fk="modo-costo-economico"]', { hasText: /menos a la semana/ }).waitFor({ timeout: 30000 });
  assert.match(await dialogo(page).locator('[data-fk="modo-costo-variado"]').innerText(), /^≈ \$[\d.]+ a la semana$/);
  assert.match(await dialogo(page).innerText(), /«Fijar»/);
  await page.locator('[data-fk="modo-economico"]').click();
  await page.locator('.aviso', { hasText: 'Se aplicará en la próxima semana' }).waitFor();
  assert.ok(await page.locator('.aviso button', { hasText: 'Aplicar a esta semana' }).count());
  assert.ok(await page.locator('[data-fk="aplicar-menu"]').isVisible(), 'botón permanente');
  assert.equal(await page.locator('[data-fk="modo-economico"]').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.match(await page.locator('[data-fk="fila-menu"]').textContent(), /Económico/);
  await page.locator('[data-fk="rest-plegado"]').evaluate((d) => { d.open = true; });
  await page.locator('[data-fk="rest-semana"]').click();
  await page.locator('[data-fk="nav-menu"]').click();
  for (const [d, dia] of [['Lu', 'lun'], ['Ma', 'mar'], ['Mi', 'mie'], ['Ju', 'jue'], ['Vi', 'vie'], ['Sa', 'sab'], ['Do', 'dom']]) {
    assert.match(await textoDesayuno(d), new RegExp(esc(nomD(ECO[dia], 'fruta', ECO[dia].desayuno.fruta))), d);
  }
  paso('«Económico» y «Restablecer semana» dejan el menú económico los 7 días (sin «Plan original»)');
  // Panel con el menú económico: la primera tarjeta es la que calcula recommend.js y se aplica
  if (CARTA_ECO) {
    await page.locator('[data-fk="panel-toggle"]').click();
    await page.clock.runFor(1500);
    await page.locator('.mejora').first().waitFor({ timeout: 10000 });
    assert.match(await page.locator('.mejora').first().textContent(), new RegExp(`^${DIA_NOMBRE[CARTA_ECO.dia]}`));
    await page.locator('.mejora button', { hasText: 'Aplicar' }).first().click();
    await page.locator('.aviso', { hasText: 'Nota del día' }).waitFor();
    await page.locator('[data-fk="panel-toggle"]').click();
    paso(`panel «Mejora tu semana» aplica la tarjeta del ${DIA_NOMBRE[CARTA_ECO.dia].toLowerCase()}`);
  } else paso('panel «Mejora tu semana»: el menú económico no tiene mejoras pendientes');
  // Vuelta al menú variado para el resto de flujos
  await page.locator('[data-fk="nav-ajustes"]').click();
  await page.locator('[data-fk="fila-menu"]').click();
  await page.locator('[data-fk="modo-variado"]').click();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  await page.locator('[data-fk="rest-plegado"]').evaluate((d) => { d.open = true; });
  await page.locator('[data-fk="rest-semana"]').click();
  await page.locator('[data-fk="nav-menu"]').click();

  // Hoy = jueves (la app abrió en él; se vuelve a él tras recorrer los días)
  await page.getByRole('button', { name: /^Ju, jueves/ }).click();
  assert.equal(await page.locator('.dia-btn[aria-pressed="true"]').getAttribute('aria-label'), 'Ju, jueves, hoy, nota A');
  await page.screenshot({ path: join(SHOTS, 'menu-390-claro.png') });

  // Flujo T5: martes, desayuno → otra fruta y otra verdura que dejan el día válido
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  await page.locator('.fila-comida', { hasText: 'Desayuno' }).click();
  await dialogo(page).waitFor();
  const deshacerHoja = page.locator('[role="dialog"] [data-fk="deshacer-hoja"]');
  assert.ok(await deshacerHoja.isDisabled(), 'deshacer del editor deshabilitado al abrir');
  // «Fijar» con texto; la leyenda, si hace falta, va arriba (antes de la primera sección) y sin «fijada».
  assert.match(await dialogo(page).locator('.btn-pin').first().innerText(), /^Fijar$/);
  if (await dialogo(page).locator('[data-fk="leyenda-estados"]').count()) {
    assert.ok(await dialogo(page).locator('[data-fk="leyenda-estados"]').evaluate((l) => !!(l.compareDocumentPosition(l.parentNode.querySelector('.btn-pin')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'leyenda antes de las secciones');
    assert.doesNotMatch(await dialogo(page).locator('[data-fk="leyenda-estados"]').innerText(), /fijada|null|undefined/);
  }
  await chip(page, esc(FRUTA)).click();
  await page.locator('[role="dialog"] .aviso', { hasText: 'Nota del día' }).waitFor();
  await chip(page, esc(VERDURA)).click();
  assert.equal(await chip(page, esc(VERDURA)).getAttribute('aria-pressed'), MARCA);
  assert.ok(await deshacerHoja.isEnabled());
  await page.screenshot({ path: join(SHOTS, 'editor-desayuno-390.png') });
  paso(`editor: elegir ${FRUTA.toLowerCase()} y ${MARCA === 'true' ? 'agregar' : 'quitar'} ${VERDURA.toLowerCase()}, aviso dentro del diálogo`);

  // Ctrl+Z dentro del editor solo deshace lo hecho desde que se abrió
  await page.keyboard.press('Control+z');
  assert.equal(await chip(page, esc(VERDURA)).getAttribute('aria-pressed'), MARCA === 'true' ? 'false' : 'true');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z'); // no hay más en el alcance del editor
  assert.equal(await chip(page, esc(FRUTA0)).getAttribute('aria-pressed'), 'true');
  assert.ok(await deshacerHoja.isDisabled());
  await chip(page, esc(FRUTA)).click();
  await chip(page, esc(VERDURA)).click();
  paso('Ctrl+Z en el editor respeta su alcance');

  // Teclado: las flechas solo mueven el foco
  const grupoFruta = page.locator('[role="dialog"] section.ranura', { hasText: 'Fruta' }).locator('.chips').first();
  await grupoFruta.locator('[tabindex="0"]').focus();
  const elegidas = async () => (await grupoFruta.locator('[aria-pressed="true"]').allTextContents()).join('|');
  const antes = await elegidas();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.equal(await elegidas(), antes);
  paso('teclado: flechas mueven el foco sin elegir');

  // Esc cierra y el foco vuelve a la fila
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.fk), 'fila-mar-desayuno');
  const compat = (await page.locator('.compatibles').count()) ? await page.locator('.compatibles').textContent() : 'sin otros almuerzos';
  assert.match(compat, /almuerzos? compatibles?|sin otros/);
  // Almuerzos compatibles: los que combinan primero, con lo que sube o baja el costo; los demás, plegados.
  if (await page.locator('.compatibles').count()) {
    const n = Number(compat.match(/\d+/)[0]);
    await page.locator('.compatibles').click();
    await dialogo(page).waitFor();
    assert.equal(await dialogo(page).locator('.selector-platos').first().locator('.chip-plato').count(), n + 1);
    assert.ok(await dialogo(page).locator('.chip-costo').count() > 0);
    assert.ok(!(await dialogo(page).locator('[data-fk="platos-otros"]').count()) || !(await dialogo(page).locator('[data-fk="platos-otros"]').evaluate((d) => d.open)));
    await page.keyboard.press('Escape');
    await dialogo(page).waitFor({ state: 'detached' });
  }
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

  // Optimizar día y deshacer (antes, una opción peor, que queda fijada)
  assert.ok(PEOR, 'hay una opción que «Optimizar» compensa');
  await page.getByRole('button', { name: new RegExp(`^${CORTO[PEOR.dia]},`) }).click();
  await page.locator('.fila-comida', { hasText: { desayuno: 'Desayuno', almuerzo: 'Almuerzo', cena: 'Cena' }[PEOR.comida] }).click();
  await dialogo(page).waitFor();
  await chip(page, esc(PEOR.nombre)).click();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  const notaAntes = await page.locator('[data-fk="insignia-dia"]').textContent();
  // Con el día todavía en A, «Optimizar» está en «Más acciones del día».
  if (!(await page.locator('[data-fk="optimizar"]').count())) await page.locator('[data-fk="acciones-dia"]').click();
  await page.locator('[data-fk="optimizar"]').click();
  await page.getByRole('heading', { name: `Optimizar ${DIA_NOMBRE[PEOR.dia].toLowerCase()}` }).waitFor();
  const notaDespues = await page.locator('[data-fk="insignia-dia"]').textContent();
  assert.notEqual(notaAntes, notaDespues);
  await page.locator('[role="dialog"] button', { hasText: 'Deshacer' }).click();
  await page.locator('[role="dialog"] .opt-resumen', { hasText: 'Cambios deshechos' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-fk="insignia-dia"]').textContent(), notaAntes);
  paso('«Optimizar día» cambia la nota y «Deshacer» la restaura');

  // Lista: la verdura elegida está; marcar el último ítem tras desplazarse; Deshacer visible
  await page.locator('[data-fk="nav-lista"]').click();
  await page.getByRole('heading', { name: 'Lista de compras' }).waitFor();
  if (ITEM_VERDURA) assert.ok(await page.locator('.item-nombre', { hasText: ITEM_VERDURA }).count(), ITEM_VERDURA);
  const ultimo = page.locator('.item input[type="checkbox"]').last();
  await ultimo.scrollIntoViewIfNeeded();
  await ultimo.check();
  const und = page.locator('#barra .btn-deshacer');
  const ub = await und.boundingBox();
  assert.ok(ub && ub.y >= 0 && ub.y < 844 && await und.isEnabled(), '«Deshacer» visible sin volver arriba');
  await page.screenshot({ path: join(SHOTS, 'lista-390-claro.png') });
  paso('lista: marcar al final y «Deshacer» a la vista');

  // Costo de la semana y producto de marca con su enlace
  assert.match(await page.locator('.costo-semana .costo-valor').first().textContent(), /^\$\d{1,3}(\.\d{3})+$/);
  {
    // La fila solo lleva «Ya lo tengo»; tocar el nombre abre la ficha: para qué es, el producto y su enlace.
    assert.equal(await page.locator('.item [data-fk^="parte-"], .item [data-fk^="desp-"], .item [data-fk^="usos-"]').count(), 0, 'sin más botones en la fila');
    const prot = page.locator('.item', { has: page.locator('.item-nombre', { hasText: 'Proteína vegetal en polvo' }) });
    if (await prot.count()) {
      await prot.locator('.item-ficha').click();
      await dialogo(page).getByRole('heading', { name: 'Proteína vegetal en polvo' }).waitFor();
      assert.match(await dialogo(page).locator('.item-producto-resumen').textContent(), /^Toning 250 g · Dollarcity · \$8\.000$/);
      assert.ok(await dialogo(page).locator('.item-producto-txt').isVisible());
      assert.match(await dialogo(page).locator('.item-usos-txt').textContent(), /^(Desayuno|Almuerzo|Cena): /);
      assert.equal(await dialogo(page).locator('.item-producto-link').count(), 0);
      await page.keyboard.press('Escape');
      await dialogo(page).waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.activeElement?.classList.contains('item-ficha'));
    }
    // Un artículo con enlace a la tienda (se abre en otra pestaña).
    const enLista = await page.evaluate(() => window.__lcApp.semanaElegida().lista.flatMap((g) => g.items).map((i) => [i.id, i.item ?? i.id]));
    const conEnlace = enLista.find(([, b]) => PRODUCTOS[b] && enlaceProducto(PRODUCTOS[b]));
    assert.ok(conEnlace, 'algún artículo tiene enlace a la tienda');
    await page.locator(`[data-fk="ficha-${conEnlace[0]}"]`).click();
    const enlace = dialogo(page).locator('.item-producto-link');
    assert.match(await enlace.textContent(), /^(Ver en|Buscar en|Ficha en) /);
    assert.equal(await enlace.getAttribute('target'), '_blank');
    await page.keyboard.press('Escape');
    await dialogo(page).waitFor({ state: 'detached' });
    // Lo que dura varias semanas: «¿Cuánto hay en casa?» en la ficha.
    await page.locator('[data-fk="ficha-huevos"]').click();
    await dialogo(page).locator('[data-fk="desp-huevos"]').waitFor();
    await page.keyboard.press('Escape');
    await dialogo(page).waitFor({ state: 'detached' });
    assert.ok((await page.locator('.item-costo').count()) > 10);
  }
  paso('lista: costo a pagar; ficha del artículo con para qué es, el producto y su enlace');

  // «Ya lo tengo»: cuenta como hecho, sale de la caja y se deshace; agrupar por tienda e índice de secciones
  {
    const caja = async () => Number((await page.locator('.costo-semana .costo-valor').textContent()).replace(/\D/g, ''));
    const antes = await caja();
    const prog = await page.locator('.progreso-num').textContent();
    await page.locator('[data-fk="tengo-huevos"]').click();
    await page.locator('.costo-etiqueta', { hasText: 'sin lo que ya tienes en casa' }).waitFor({ state: 'attached' });
    assert.ok(await caja() < antes, 'la caja baja');
    assert.equal(await page.locator('[data-fk="tengo-huevos"]').getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('[data-fk="item-huevos"]').isChecked());
    assert.notEqual(await page.locator('.progreso-num').textContent(), prog);
    // Lo que ya hay en casa pasa al final de la sección, en la línea plegable «En casa».
    await page.locator('.aviso', { hasText: 'Huevos: al final de la sección, en «En casa»' }).waitFor();
    assert.ok(await page.locator('[data-fk="tengo-huevos"]').isHidden());
    await page.locator('[data-fk="en-casa-huevos_lacteos"]').click();
    await page.locator('[data-fk="tengo-huevos"]').click();
    assert.equal(await caja(), antes);
    // En el teléfono, «Por tienda» está en «Más acciones».
    assert.equal(await page.locator('main [data-fk="orden-tienda"]').count(), 0);
    await page.locator('[data-fk="menu-lista"]').click();
    await dialogo(page).locator('[data-fk="orden-tienda"]').click();
    await dialogo(page).waitFor({ state: 'detached' });
    assert.match(await page.locator('.categoria-nombre').first().textContent(), /Plaza o fruver/);
    assert.ok(await page.locator('.categoria[data-cat="tienda-d1"]').count());
    await page.locator('[data-fk="ir-tienda-d1"]').click();
    await page.waitForFunction(() => document.activeElement?.dataset.fk === 'cat-tienda-d1');
    await page.locator('[data-fk="menu-lista"]').click();
    await dialogo(page).locator('[data-fk="orden-categoria"]').click();
    await dialogo(page).waitFor({ state: 'detached' });
    assert.match(await page.locator('.categoria-nombre').first().textContent(), /Frutas/);
  }
  paso('lista: «Ya lo tengo» descuenta de la caja; por tienda y con índice de secciones');

  // La barra queda en el mismo sitio al cambiar de pestaña
  {
    const sitios = [];
    const titulos = [];
    for (const v of ['menu', 'ajustes', 'lista']) {
      await page.locator(`[data-fk="nav-${v}"]`).click();
      // El título dice la pestaña (cambia de ancho); la barra, su alto y el sitio del título no cambian.
      sitios.push(await page.evaluate(() => { const r = document.querySelector('.barra-titulo').getBoundingClientRect(); return `${r.left},${r.top},${document.getElementById('barra').offsetHeight}`; }));
      titulos.push(await page.locator('.barra-titulo').innerText());
    }
    assert.equal(new Set(sitios).size, 1, `la barra cambia de sitio: ${sitios.join(' | ')}`);
    assert.deepEqual(titulos, ['Menú', 'Ajustes', 'Lista de compras']);
    assert.ok(await page.locator('#barra [data-fk="compartir"]').isVisible(), 'en el teléfono, los botones de la lista van en la barra');
    paso('la barra superior: mismo sitio y alto en las tres secciones, con el nombre de la pestaña');
  }

  // Compartir: ruta de respaldo (sin navigator.share)
  await page.evaluate(() => { try { delete Navigator.prototype.share; } catch { /* */ } });
  await page.locator('[data-fk="compartir"]').scrollIntoViewIfNeeded();
  await page.locator('[data-fk="compartir"]').click();
  // Hoja de opciones: toda la lista o solo lo que falta.
  const vistaAntes = await page.locator('[data-fk="compartir-vista"]').textContent();
  // Con algo ya marcado, se abre en «Solo lo que falta».
  const haMarcados = (await page.evaluate(() => Object.keys(window.__lcApp.semanaElegida().compras).length)) > 0;
  assert.equal(await page.locator('[data-fk="compartir-que-true"]').getAttribute('aria-pressed'), String(haMarcados));
  assert.doesNotMatch(vistaAntes, /se usan ~|se come /, 'el texto compartido no trae notas de cocina');
  await page.locator(`[data-fk="compartir-que-${!haMarcados}"]`).click();
  // La vista previa muestra lo que se va a enviar y cambia con la opción.
  assert.match(vistaAntes, /\S/);
  assert.notEqual(await page.locator('[data-fk="compartir-vista"]').textContent(), vistaAntes);
  await page.locator('[data-fk="compartir-enviar"]').click();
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
  // En el teléfono, la tarjeta del costo es una línea que se abre al tocarla.
  assert.equal(await page.locator('.costo-come').isVisible(), false);
  await page.locator('[data-fk="costo-resumen"]').click();
  assert.ok(await page.locator('.costo-come').isVisible());
  await page.locator('[data-fk="costo-resumen"]').click();
  await page.locator('[data-fk="ir-compras"]').click();
  await page.waitForTimeout(100);
  assert.ok(await page.locator('#nav').isHidden());
  assert.ok(await page.locator('[data-fk="salir-super"]').isVisible());
  // En la tienda no estorban Compartir, Imprimir ni el aviso del menú.
  assert.equal(await page.locator('[data-fk="compartir"]:visible, [data-fk="imprimir"]:visible, .aviso-pendientes').count(), 0);
  // El modo supermercado oculta lo comprado; al salir, «Ocultar comprados» vuelve a como estaba.
  assert.ok(await page.locator('[data-fk="ocultar"]').isChecked());
  assert.ok(await page.locator('.item.marcado').first().isHidden());
  // Filas cortas (sin «Ya lo tengo» sin usar) y la semana en una línea, sin la nota.
  assert.equal(await page.locator('.item-tengo[aria-pressed="false"]:visible').count(), 0);
  await page.locator('[data-fk="semana-compacta"]').waitFor();
  assert.equal(await page.locator('.selector-semana, .nota-proxima').count(), 0);
  // Lo que falta por pagar baja al marcar; en la tienda no se ofrece dividir la lista.
  const faltaNum = async () => Number((await page.locator('[data-fk="super-falta"] strong').textContent()).replace(/\D/g, ''));
  const falta0 = await faltaNum();
  const fkMarcar = await page.locator('.item:not(.marcado) input[type="checkbox"]').first().getAttribute('data-fk');
  await page.locator(`[data-fk="${fkMarcar}"]`).check();
  await page.waitForFunction((f) => Number(document.querySelector('[data-fk="super-falta"] strong').textContent.replace(/\D/g, '')) < f, falta0);
  assert.ok(await faltaNum() < falta0, 'lo que falta baja al marcar');
  await page.locator('.btn-deshacer.en-franja').click();
  await page.waitForFunction((f) => Number(document.querySelector('[data-fk="super-falta"] strong').textContent.replace(/\D/g, '')) === f, falta0);
  assert.equal(await page.locator('.item-dividir').count(), 0, 'sin «Dividir la lista» en la tienda');
  await page.screenshot({ path: join(SHOTS, 'super-390.png') });
  await page.locator('[data-fk="salir-super"]').click();
  assert.ok(await page.locator('#nav').isVisible());
  assert.ok(!(await page.locator('[data-fk="ocultar"]').isChecked()));
  paso('«Ocultar comprados», «Ir de compras» y la tarjeta del costo plegable');

  // «Tengo parte», «Para qué es», cosas propias y compra dividida
  {
    const caja = async () => Number((await page.locator('.costo-semana .costo-valor').textContent()).replace(/\D/g, ''));
    const total = async () => Number((await page.locator('.progreso-num').textContent()).split('/')[1]);
    const antes = await caja();
    const n0 = await total();
    // «Tengo una parte» está en la ficha del artículo (se abre tocando el nombre); la hoja reemplaza a la ficha.
    const candidatos = await page.evaluate(() => window.__lcApp.semanaElegida().lista.flatMap((g) => g.items).filter((i) => i.fraccionable).map((i) => i.id));
    let id = null;
    for (const c of candidatos) {
      await page.locator(`[data-fk="ficha-${c}"]`).click();
      await dialogo(page).waitFor();
      if (await dialogo(page).locator(`[data-fk="parte-${c}"]`).count()) { id = c; break; }
      await page.keyboard.press('Escape');
      await dialogo(page).waitFor({ state: 'detached' });
    }
    assert.ok(id, 'hay un artículo con «Tengo una parte»');
    await dialogo(page).locator(`[data-fk="parte-${id}"]`).click();
    await page.locator('[data-fk="parte-guardar"]').click();
    await dialogo(page).waitFor({ state: 'detached' });
    await page.waitForFunction((x) => document.activeElement?.dataset.fk === `ficha-${x}`, id);
    assert.match(await page.locator(`[data-fk="item-${id}"] ~ .item-textos .item-notas`).textContent(), /ya hay 1 en casa/);
    assert.ok(await caja() < antes, 'con «Tengo parte» la caja baja');
    const conParte = await caja();
    await page.locator('[data-fk="extra-nombre"]').fill('Café');
    await page.locator('[data-fk="extra-nombre"]').press('Enter');
    await page.locator('[data-fk="extra-x1"]').waitFor();
    assert.equal(await total(), n0 + 1, 'la cosa propia cuenta en el progreso');
    assert.equal(await caja(), conParte, 'no suma al costo');
    await page.locator('[data-fk="menu-lista"]').click();
    await page.locator('[data-fk="dos-compras"]').click();
    await page.locator('[data-fk="compra-2"]').click();
    await page.locator('[data-fk="compra-2"][aria-pressed="true"]').waitFor();
    assert.ok(await page.locator('[data-fk^="item-"][data-fk$="@2"]').count() > 0, 'la segunda compra tiene sus filas');
    assert.equal(await page.locator('.categoria[data-cat="granos"]').count(), 0, 'los granos van en la primera compra');
    assert.ok(await page.locator('[data-fk="extra-x1"]').count(), 'las cosas propias se ven en las dos compras');
    await page.locator('[data-fk="menu-lista"]').click();
    await page.locator('[data-fk="dos-compras"]').click();
    await page.locator('[data-fk="compra-1"]').waitFor({ state: 'detached' });
    await page.locator('[data-fk="quitar-x1"]').click();
    await page.locator('[data-fk="extra-x1"]').waitFor({ state: 'detached' });
    await page.locator(`[data-fk="ficha-${id}"]`).click();
    await dialogo(page).locator(`[data-fk="parte-${id}"][aria-pressed="true"]`).click();
    await page.locator('[data-fk="parte-quitar"]').click();
    await dialogo(page).waitFor({ state: 'detached' });
    assert.equal(await caja(), antes);
  }
  paso('lista: «Tengo una parte» desde la ficha, cosas propias y compra dividida');

  // La sección va en la dirección: recargar la conserva y «Atrás» vuelve a la anterior
  await page.locator('[data-fk="nav-ajustes"]').click();
  assert.equal(page.url(), `${URL}#ajustes`);
  await page.reload();
  await page.getByRole('heading', { name: 'Ajustes', exact: true }).waitFor();
  await page.goBack();
  await page.getByRole('heading', { name: 'Lista de compras' }).waitFor();
  await page.locator('[data-fk="menu-lista"]').click();
  await page.goBack();
  await dialogo(page).waitFor({ state: 'detached' });
  assert.equal(page.url(), `${URL}#lista`, 'cerrar una hoja no cambia de sección');
  paso('la sección se conserva al recargar y «Atrás» vuelve a la anterior');

  // Persistencia tras recargar
  await page.reload();
  await page.locator('[data-fk="nav-menu"]').click();
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), new RegExp(esc(FRUTA_SEL)));
  paso('persistencia tras recargar');

  // Ajustes: kcal con separador de miles (en móvil, la persona se abre en una hoja desde la lista)
  await page.locator('[data-fk="nav-ajustes"]').click();
  await page.locator('.persona-fila').first().click();
  await dialogo(page).waitFor();
  const kcal = page.locator('.kcal-input').first();
  await kcal.fill('2.100');
  await kcal.press('Tab');
  assert.equal(await page.locator('.kcal-input').first().inputValue(), '2.100');
  paso('ajustes: «2.100» se interpreta como 2100');

  // Ajustes: edad en años y calculadora de calorías (hombre de 55 años, 80 kg, 178 cm, actividad ligera:
  // Mifflin-St Jeor 1.642,5 × 1,375 ≈ 2.258 → 2.250 kcal)
  const persona1 = page.locator('.persona').first();
  const anios = persona1.locator('[data-fk^="anios-"]');
  await anios.fill('55');
  await anios.press('Tab');
  await persona1.locator('.nota-campo', { hasText: 'Sin edad' }).waitFor({ state: 'detached' });
  await persona1.locator('[data-fk^="calc-"]').click();
  await page.locator('.persona').first().locator('[data-fk^="peso-"]').waitFor();
  for (const [campo, v] of [['peso', '80'], ['estatura', '178']]) {
    const c = page.locator('.persona').first().locator(`[data-fk^="${campo}-"]`);
    await c.fill(v);
    await c.press('Tab');
  }
  await page.locator('.persona').first().locator('.calc-resultado', { hasText: 'Sugeridas: 2.250 kcal' }).waitFor();
  await page.screenshot({ path: join(SHOTS, 'ajustes-calculadora-390.png') });
  // La cifra calculada también es una opción junto a las de referencia.
  const chipCalc = page.locator('.persona').first().locator('[data-fk$="-calc"]');
  assert.match(await chipCalc.textContent(), /^Calculadas2\.250$/);
  await page.locator('.persona').first().locator('[data-fk^="usar-kcal-"]').click();
  await page.locator('.aviso', { hasText: 'Calorías de' }).waitFor();
  assert.equal(await page.locator('.kcal-input').first().inputValue(), '2.250');
  assert.equal(await chipCalc.getAttribute('aria-pressed'), 'true');
  // Vuelta a como estaba (2.100 kcal, sin edad, peso ni estatura) para los pasos siguientes.
  for (const campo of ['anios', 'peso', 'estatura']) {
    const c = page.locator('.persona').first().locator(`[data-fk^="${campo}-"]`);
    await c.fill('');
    await c.press('Tab');
  }
  await page.locator('.kcal-input').first().fill('2.100');
  await page.locator('.kcal-input').first().press('Tab');
  await page.locator('.persona').first().locator('.nota-campo', { hasText: 'Sin edad' }).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  paso('ajustes: edad en años y calculadora de calorías');

  // Ajustes: sin pescado → la semana se repara y la lista no lleva pescado; se deshace.
  await page.locator('[data-fk="fila-exclusiones"]').click();
  await dialogo(page).waitFor();
  await page.locator('[data-fk="excluir-pescado"]').click();
  await page.locator('.aviso', { hasText: 'Sin pescado: se cambiaron' }).waitFor();
  assert.equal(await page.locator('[data-fk="excluir-pescado"]').getAttribute('aria-checked'), 'true');
  await page.screenshot({ path: join(SHOTS, 'ajustes-exclusiones-390.png') });
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.match(await page.locator('[data-fk="fila-exclusiones"]').textContent(), /Sin pescado/);
  await page.locator('[data-fk="nav-lista"]').click();
  const listaSinPez = await page.locator('main').innerText();
  assert.ok(!/Salmón|Sardinas|Atún|Trucha|Tilapia/.test(listaSinPez), 'la lista no lleva pescado');
  // Nota de la semana sin pescado: primero lo que falta, en palabras de casa y con qué lo da; personas iguales, juntas.
  await page.locator('[data-fk="nav-menu"]').click();
  await page.locator('[data-fk="insignia-semana"]').click();
  const faltas = await dialogo(page).locator('[data-fk="det-faltas"]').innerText();
  assert.match(faltas, /Omega-3 de pescado: llega al \d+\s% de lo que necesita\. Lo da el pescado/);
  assert.doesNotMatch(await dialogo(page).innerText(), /EPA y DHA\)? \(|Bajo en/);
  assert.ok(await dialogo(page).locator('[data-fk="det-faltas"]').evaluate((f) => !!(f.compareDocumentPosition(document.querySelector('[data-fk="det-alcance"]')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'lo que falta, antes de la explicación');
  assert.ok(await dialogo(page).locator('.det-persona').count() < 4, 'personas con el mismo resultado, juntas');
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  await page.locator('[data-fk="nav-lista"]').click();
  await page.locator('[data-fk^="deshacer-global"]').first().click();
  await page.locator('[data-fk="nav-ajustes"]').click();
  assert.match(await page.locator('[data-fk="fila-exclusiones"]').textContent(), /Nada excluido para el hogar$/);
  await page.locator('[data-fk="fila-exclusiones"]').click();
  assert.equal(await page.locator('[data-fk="excluir-pescado"]').getAttribute('aria-checked'), 'false');
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  paso('ajustes: sin pescado repara la semana y la lista; deshacer lo devuelve');

  // Persona vegetariana: el menú del hogar no cambia; a ella se le cambia lo suyo y el menú lo muestra.
  await page.locator('.persona-fila:not(.persona-fila-nueva):not(.fila-ajuste)').nth(2).click();
  await dialogo(page).waitFor();
  await dialogo(page).locator('summary[data-fk^="excluye-"]').click();
  await dialogo(page).locator('[data-fk$="-vegetariano"]').click();
  await page.locator('.aviso', { hasText: 'vegetariano (su plato cambia solo para esa persona)' }).waitFor();
  assert.equal(await dialogo(page).locator('[data-fk$="-vegetariano"]').getAttribute('aria-checked'), 'true');
  await page.screenshot({ path: join(SHOTS, 'ajustes-persona-vegetariana-390.png') });
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.match(await page.locator('.persona-fila').nth(2).textContent(), /Vegetariano/);
  await page.locator('[data-fk="nav-menu"]').click();
  await page.locator('.fila-cambio').first().waitFor();
  assert.match(await page.locator('.fila-cambio').first().textContent(), /^Persona 3: .+ en vez de .+/);
  await page.screenshot({ path: join(SHOTS, 'menu-persona-vegetariana-390.png') });
  await page.locator('[data-fk^="deshacer-global"]').first().click();
  await page.locator('.fila-cambio').first().waitFor({ state: 'detached' });
  await page.locator('[data-fk="nav-ajustes"]').click();
  paso('persona vegetariana: solo su plato cambia, el menú muestra el cambio; deshacer lo quita');

  // Ajustes: lista de personas + hoja de detalle (añadir abre la nueva; ‹ › navega; duplicar; quitar cierra)
  const nFilas = await page.locator('.persona-fila:not(.persona-fila-nueva):not(.fila-ajuste)').count();
  assert.ok(nFilas >= 1);
  // Con detalles, debajo va la cuenta de personas con las calorías del hogar (en la vista sencilla no se repite).
  if (await page.locator('.personas-total').count()) assert.match(await page.locator('.personas-total').textContent(), new RegExp(`^Hogar: ${nFilas} personas · `));
  await page.locator('[data-fk="anadir"]').click();
  await dialogo(page).waitFor();
  assert.match(await page.locator('.hoja-titulo').textContent(), new RegExp(`· ${nFilas + 1} de ${nFilas + 1}$`));
  await page.locator('[data-fk="persona-ant"]').click();
  assert.match(await page.locator('.hoja-titulo').textContent(), new RegExp(`· ${nFilas} de ${nFilas + 1}$`));
  await page.locator('[data-fk="persona-sig"]').click();
  // Duplicar y quitar van al final de la ficha, con su nombre; la creatina explica su dosis.
  assert.equal((await page.locator('[role="dialog"] [data-fk^="quitar-"]').textContent()).trim(), 'Quitar del hogar');
  assert.match(await page.locator('[role="dialog"] .nota-creatina').textContent(), /^3 g al día, solo si/);
  await page.locator('[role="dialog"] [data-fk^="duplicar-"]').click();
  await page.locator('.aviso', { hasText: 'duplicada' }).waitFor();
  assert.match(await page.locator('.hoja-titulo').textContent(), new RegExp(`· ${nFilas + 2} de ${nFilas + 2}$`));
  await page.screenshot({ path: join(SHOTS, 'ajustes-persona-hoja-390.png') });
  await page.locator('[role="dialog"] [data-fk^="quitar-"]').click();
  await dialogo(page).waitFor({ state: 'detached' });
  await page.locator('.persona-fila:not(.fila-ajuste)').last().locator('..').waitFor();
  await page.locator('.persona-fila:not(.persona-fila-nueva):not(.fila-ajuste)').last().click();
  await dialogo(page).waitFor();
  await page.locator('[role="dialog"] [data-fk^="quitar-"]').click();
  await dialogo(page).waitFor({ state: 'detached' });
  assert.equal(await page.locator('.persona-fila:not(.persona-fila-nueva):not(.fila-ajuste)').count(), nFilas);
  await page.screenshot({ path: join(SHOTS, 'ajustes-personas-390.png') });
  paso('ajustes: lista de personas con hoja de detalle (añadir, navegar, duplicar y quitar)');

  // Ajustes: reparto de las comidas (preset y personalizado, con validación de la suma)
  await page.locator('[data-fk="fila-reparto"]').click();
  await dialogo(page).waitFor();
  await page.locator('[data-fk="reparto-almuerzo_fuerte"]').click();
  await page.locator('.aviso', { hasText: 'Reparto de las comidas: 30/45/25 %' }).waitFor();
  assert.equal(await page.locator('[data-fk="reparto-almuerzo_fuerte"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-fk="reparto-desayuno"]').count(), 0, 'los campos solo con «Personalizado»');
  await page.locator('[data-fk="reparto-personalizado"]').click();
  await page.locator('[data-fk="reparto-desayuno"]').fill('40');
  await page.locator('[data-fk="reparto-usar"]').click();
  await page.locator('.reparto .ayuda', { hasText: 'deben sumar 100 %' }).waitFor();
  await page.screenshot({ path: join(SHOTS, 'ajustes-reparto-390.png') });
  await page.locator('[data-fk="reparto-equilibrado"]').click();
  await page.locator('.aviso', { hasText: 'Reparto de las comidas: 30/40/30 %' }).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  assert.match(await page.locator('[data-fk="fila-reparto"]').textContent(), /Equilibrado · 30\/40\/30 %/);
  paso('ajustes: reparto de las comidas (preset, suma inválida avisada, vuelta a 30/40/30)');

  // Ajustes: exportar como texto e importarlo en otro dispositivo (desde la bienvenida), una semana
  // después y sin el hogar: el menú (con lo fijado) se aplica a su semana; el hogar no se toca.
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
  await page.locator('[data-fk="exportar"]').click();
  await dialogo(page).waitFor();
  await page.screenshot({ path: join(SHOTS, 'exportar-390.png') });
  await page.locator('[data-fk="exportar-compartir"]').click();
  await page.locator('.aviso', { hasText: 'Mensaje copiado' }).waitFor();
  const mensajeCfg = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(mensajeCfg, /^Menú y lista de compras · ajustes para otro dispositivo\n.+\n.+\nLC2\.[A-Za-z0-9_-]+\.$/);
  assert.ok(mensajeCfg.length < 2500, `mensaje corto (${mensajeCfg.length})`);
  await page.locator('[data-fk="exportar-copiar"]').click();
  await page.locator('.aviso', { hasText: 'Código copiado' }).waitFor();
  const textoCfg = await page.evaluate(() => navigator.clipboard.readText()); // solo el código
  assert.ok(mensajeCfg.endsWith(textoCfg) && textoCfg.startsWith('LC2.'));
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'detached' });
  const otro = await nuevaPagina({}, new Date(2026, 11, 17, 12, 0, 0));
  await otro.page.goto(URL);
  await otro.page.locator('[data-fk="b-importar"]').click();
  await otro.page.locator('[data-fk="importar-texto"]').fill('texto cualquiera');
  await otro.page.locator('.pegar-error', { hasText: 'No se encontró el código' }).waitFor();
  assert.ok(await otro.page.locator('[data-fk="importar-aplicar"]').isDisabled());
  await otro.page.locator('[data-fk="importar-texto"]').fill(textoCfg);
  await otro.page.locator('.importar-detalle', { hasText: 'se aplica a esta semana' }).waitFor();
  await otro.page.locator('[data-fk="importar-hogar"]').uncheck();
  await otro.page.screenshot({ path: join(SHOTS, 'importar-texto-390.png') });
  await otro.page.locator('[data-fk="importar-aplicar"]').click();
  await otro.page.getByRole('heading', { name: 'Semana del 14 al 20 de dic.' }).waitFor();
  await otro.page.getByRole('button', { name: /^Ma, martes/ }).click();
  assert.match(await otro.page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), new RegExp(`${esc(VERDURA_SEL)}.*${esc(FRUTA_SEL)}`));
  await otro.page.locator('[data-fk="nav-ajustes"]').click();
  // Las preferencias viajan: la vista (sencilla o con detalles) es la del dispositivo de origen; el hogar guardado sigue igual.
  const detallesOrigen = await page.evaluate(() => JSON.parse(localStorage.getItem('lc:prefs')).detalles);
  assert.equal(await otro.page.evaluate(() => JSON.parse(localStorage.getItem('lc:prefs')).detalles), detallesOrigen);
  assert.equal((await otro.page.locator('.persona-fila').first().textContent()).includes('kcal'), detallesOrigen);
  assert.equal(await otro.page.evaluate(() => JSON.parse(localStorage.getItem('lc:config')).personas[0].kcal), 1900);
  // Edad de un niño sin peso ni estatura: sus calorías pasan a las de referencia para su edad.
  await otro.page.locator('.persona-fila').nth(1).click();
  await dialogo(otro.page).waitFor();
  const aniosNino = dialogo(otro.page).locator('[data-fk^="anios-"]');
  await aniosNino.fill('7');
  await aniosNino.press('Tab');
  await otro.page.waitForFunction(() => window.__lcApp.state.config.personas[1].anios === 7);
  const kcalNino = await otro.page.evaluate(() => window.__lcApp.state.config.personas[1].kcal);
  assert.ok(kcalNino >= 1300 && kcalNino <= 1800, `kcal de referencia para 7 años: ${kcalNino}`);
  await dialogo(otro.page).locator('.nota-campo', { hasText: 'Las de referencia para 7 años' }).waitFor();
  await otro.ctx.close();
  paso('exportar (código corto y mensaje) e importar solo el código: el menú fijado pasa a la semana del otro dispositivo; el hogar desmarcado no cambia; la edad de un niño pone sus calorías de referencia');

  // Reinicio del lunes 03:00
  await page.locator('[data-fk="nav-menu"]').click();
  // jueves 12:00 → lunes 11:00; fastForward dispara una vez el intervalo de 60 s ya vencido.
  await page.clock.fastForward(95 * 3600 * 1000);
  await page.locator('.aviso', { hasText: 'Nueva semana' }).waitFor({ timeout: 5000 });
  await page.getByRole('heading', { name: 'Semana del 14 al 20 de dic.' }).waitFor();
  await page.getByRole('button', { name: /^Lu, lunes/ }).click();
  // Semana nueva con el menú variado y la rotación de esa semana: el lunes desayuna lo que el domingo anterior
  const VAR2 = semanaInicial('variado', rotacionDe('2026-12-14'));
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), new RegExp(esc(nomD(VAR2.lun, 'fruta', VAR2.lun.desayuno.fruta))));
  // El martes conserva lo que se fijó en el editor (fruta y verdura)
  await page.getByRole('button', { name: /^Ma, martes/ }).click();
  assert.match(await page.locator('.fila-comida', { hasText: 'Desayuno' }).textContent(), new RegExp(`${esc(VERDURA_SEL)}.*${esc(FRUTA_SEL)}`));
  assert.equal(await page.locator('.kcal-input').count(), 0);
  paso('el lunes 03:00 reinicia el menú, conserva el hogar y los elementos fijados');
  await ctx.close();

  // Despensa, semanas guardadas y modo sin conexión
  {
    const { ctx: cd, page: pd } = await nuevaPagina();
    await pd.goto(URL);
    await pd.getByRole('button', { name: 'Ver el menú' }).click();
    await pd.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 15000 });
    // Guardar la semana (Ajustes → Semanas guardadas)
    await pd.locator('[data-fk="nav-ajustes"]').click();
    await pd.locator('[data-fk="fila-guardadas"]').click();
    // Vacía: una frase; cómo se usan, solo cuando ya hay alguna.
    assert.equal(await dialogo(pd).locator('[data-fk="guardadas-uso"]').count(), 0);
    assert.doesNotMatch(await dialogo(pd).innerText(), /Caben/);
    await pd.locator('[data-fk="guardada-nombre"]').fill('Favorita');
    await pd.locator('[data-fk="guardar-semana"]').click();
    await dialogo(pd).locator('.guardada-fila', { hasText: 'Favorita' }).waitFor();
    // El mismo nombre otra vez: se pide otro (no quedan dos «Favorita»)
    await pd.locator('[data-fk="guardada-nombre"]').fill('favorita');
    await pd.locator('[data-fk="guardar-semana"]').click();
    await dialogo(pd).locator('#guardada-aviso', { hasText: 'Ya hay una semana guardada' }).waitFor();
    assert.equal(await dialogo(pd).locator('.guardada-fila').count(), 1);
    assert.equal(await dialogo(pd).locator('[data-fk="guardadas-uso"]').count(), 1);
    await pd.screenshot({ path: join(SHOTS, 'guardadas-390.png') });
    await pd.keyboard.press('Escape');
    assert.match(await pd.locator('[data-fk="fila-guardadas"]').textContent(), /1 guardada: Favorita/);
    // Despensa: con 2½ paquetes de avena en casa, la avena no se compra
    await pd.locator('[data-fk="nav-lista"]').click();
    const total0 = await pd.locator('.progreso-num').textContent();
    await pd.locator('[data-fk="ficha-avena"]').click();
    await dialogo(pd).locator('[data-fk="desp-avena"]').click();
    for (let i = 0; i < 10; i += 1) await pd.locator('[data-fk="desp-mas"]').click();
    assert.equal(await pd.locator('.parte-valor').textContent(), '2½ paquetes de 500 g');
    await pd.locator('[data-fk="desp-guardar"]').click();
    const avena = pd.locator('li:has([data-fk="item-avena"])');
    // Lo que alcanza va al final de la sección, en la línea plegable «En casa».
    await pd.locator('[data-fk="en-casa-granos"]', { hasText: 'Avena' }).click();
    await avena.locator('.item-cant', { hasText: 'En la despensa' }).waitFor();
    assert.ok(await pd.locator('[data-fk="item-avena"]').isChecked(), 'lo que alcanza cuenta como «Ya lo tengo»');
    assert.notEqual(await pd.locator('.progreso-num').textContent(), total0);
    assert.equal(await avena.locator('[data-fk="tengo-avena"]').count(), 0);
    // Se compra la granola: lo que sobre de la bolsa pasa a la semana siguiente
    await pd.locator('[data-fk="item-granola"]').check();
    await pd.locator('[data-fk="menu-lista"]').click();
    await pd.locator('[data-fk="abrir-despensa"]').click();
    await dialogo(pd).locator('[data-fk="despensa-avena"]', { hasText: 'Alcanza para esta semana' }).waitFor();
    // Lo que no se usa esta semana va plegado aparte.
    if (await dialogo(pd).locator('[data-fk="despensa-otros"]').count()) {
      assert.equal(await dialogo(pd).locator('[data-fk="despensa-otros"]').evaluate((d) => d.open), false);
      assert.equal(await dialogo(pd).locator('.despensa-lista').first().locator('text=No se usa esta semana').count(), 0);
    }
    await pd.screenshot({ path: join(SHOTS, 'despensa-390.png') });
    // Cada artículo se edita dentro de la despensa: al guardar, vuelve a la despensa con el artículo a la vista.
    await dialogo(pd).locator('[data-fk="despensa-chia"]').click();
    await dialogo(pd).locator('[data-fk="desp-mas"]').click();
    await dialogo(pd).locator('[data-fk="desp-guardar"]').click();
    await dialogo(pd).locator('[data-fk="despensa-chia"]', { hasText: 'Hay' }).waitFor();
    // «No hay» no se repite en cada fila; lo que hay va arriba.
    assert.equal(await dialogo(pd).getByText(/^No hay ·/).count(), 0);
    assert.equal(await dialogo(pd).getByText(/Se compra [2-9]|se compra [2-9]/).count(), 0, '«se compran 2…»');
    const primeras = await dialogo(pd).locator('.despensa-lista').first().locator('.persona-fila-meta').allInnerTexts();
    const iHay = primeras.map((t) => t.startsWith('Hay'));
    assert.ok(iHay.indexOf(false) === -1 || iHay.lastIndexOf(true) < iHay.indexOf(false), `lo que hay, arriba: ${primeras.join(' | ')}`);
    await dialogo(pd).locator('[data-fk="despensa-lentejas"]').click();
    await dialogo(pd).locator('[data-fk="desp-volver"]').click();
    await dialogo(pd).locator('[data-fk="despensa-lentejas"]').waitFor();
    await pd.keyboard.press('Escape');
    // Sin conexión: la app abre igual, con lo guardado
    await cd.setOffline(true);
    await pd.reload();
    await pd.locator('li:has([data-fk="item-avena"]) .item-cant', { hasText: 'En la despensa' }).waitFor({ state: 'attached' });
    await cd.setOffline(false);
    // Lunes: la despensa resta lo que pidió el menú y suma la granola comprada; el aviso ofrece la semana guardada
    await pd.clock.fastForward(95 * 3600 * 1000);
    const aviso = pd.locator('.aviso', { hasText: 'Nueva semana' });
    await aviso.waitFor({ timeout: 5000 });
    const d = await pd.evaluate(() => JSON.parse(localStorage.getItem('lc:despensa')));
    assert.equal(d.weekId, '2026-12-14');
    assert.ok(d.items.avena > 500 && d.items.avena < 1250, `avena: ${d.items.avena}`);
    assert.ok(d.items.granola > 300, `granola: ${d.items.granola}`);
    await aviso.getByRole('button', { name: 'Usar una guardada' }).click();
    await dialogo(pd).locator('[data-fk="usar-g1"]').click();
    await pd.locator('.aviso', { hasText: 'menú de «Favorita»' }).waitFor();
    await cd.close();
  }
  paso('despensa (lo que alcanza no se compra; al empezar la semana resta lo usado y suma lo comprado), semanas guardadas y la app sin conexión');

  // Móvil táctil: la hoja no se cierra con un «Atrás» espurio ni con un toque fantasma en el fondo
  {
    const { ctx: cm, page: pm } = await nuevaPagina({ hasTouch: true, isMobile: true });
    await pm.goto(URL);
    await pm.getByRole('button', { name: 'Ver el menú' }).tap();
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

  // Bienvenida con la lista de Ajustes: «Somos 2», detalle en una hoja, menú inicial aplicado en el acto
  {
    const { ctx: cb, page: pb } = await nuevaPagina();
    await pb.goto(URL);
    await pb.getByRole('heading', { name: '¿Quiénes comen en casa?' }).waitFor();
    await pb.screenshot({ path: join(SHOTS, 'bienvenida-lista-390.png') });
    await pb.locator('[data-fk="b-somos-2"]').click();
    await pb.locator('.bienvenida-pie strong', { hasText: '2 personas' }).waitFor();
    assert.equal(await pb.locator('.bienvenida-pie strong').textContent(), '2 personas');
    await pb.locator('.persona-fila').nth(1).click();
    await dialogo(pb).getByRole('heading', { name: 'Persona 2 · 2 de 2' }).waitFor();
    await dialogo(pb).getByPlaceholder('Nombre (opcional)').fill('Ana');
    await dialogo(pb).getByPlaceholder('Nombre (opcional)').blur();
    await pb.keyboard.press('Escape');
    await dialogo(pb).waitFor({ state: 'hidden' });
    await pb.locator('.persona-fila:not(.fila-ajuste)', { hasText: 'Ana' }).waitFor();
    // La pregunta de la bienvenida se ve en el teléfono (antes solo la leían los lectores de pantalla).
    assert.ok((await pb.locator('.vista-bienvenida > h1').boundingBox()).height > 20, 'el título de la bienvenida se ve');
    // Lo demás va plegado en «Más opciones»
    assert.equal(await pb.locator('[data-fk="fila-menu"]').isVisible(), false);
    await pb.locator('[data-fk="bienvenida-mas"] > summary').click();
    await pb.locator('[data-fk="fila-menu"]').click();
    await dialogo(pb).locator('[data-fk="modo-muy_economico"]').click();
    assert.equal(await dialogo(pb).locator('[data-fk="aplicar-menu"]').count(), 0, 'en la bienvenida se aplica sin botón');
    await pb.keyboard.press('Escape');
    await pb.locator('[data-fk="fila-menu"]', { hasText: 'Muy económico' }).waitFor();
    await pb.locator('[data-fk="b-listo"]').click();
    await pb.getByRole('heading', { name: /Semana del/ }).waitFor();
    // El menú de esta semana ya es el muy económico (sin pasar por «Aplicar a esta semana»).
    assert.equal(semanaInicial('muy_economico').mar.almuerzo.ranuras.proteina, 'sardinas');
    await pb.getByRole('button', { name: /^Ma,/ }).click();
    assert.match((await pb.locator('.fila-comida', { hasText: 'Almuerzo' }).locator('.fila-valor').allTextContents()).join(' · '), /Sardinas/);
    await pb.reload();
    await pb.getByRole('heading', { name: /Semana del/ }).waitFor();
    assert.equal(await pb.getByRole('heading', { name: '¿Quiénes comen en casa?' }).count(), 0);
    await cb.close();
    paso('bienvenida: «Somos 2», detalle de la persona en una hoja y menú inicial aplicado a esta semana');
  }

  // Guía de primer uso, presupuesto, menores sin polvos, cómo prepararlo y «Compartir» sin «null»
  {
    const { ctx: cg, page: pg } = await nuevaPagina();
    await pg.goto(URL);
    await pg.getByRole('button', { name: 'Ver el menú' }).click();
    await pg.locator('[data-fk="guia"]').waitFor();
    await pg.locator('[data-fk="guia-cerrar"]').click();
    assert.equal(await pg.locator('[data-fk="guia"]').count(), 0);
    assert.equal(await pg.evaluate(() => window.__lcApp.state.prefs.guiaVista), true);
    // Una niña de 6 años: su cena sin polvos, con la nota en el menú
    await pg.evaluate(async () => { const S = await import('/js/core/state.js'); const a = window.__lcApp; const id = a.state.config.personas[3].id; a.commit((st) => S.actualizarPersona(st, id, { anios: 6, nombre: 'Sofía' }), 'edad'); });
    await pg.locator('.tarjeta-dia', { hasText: /Sofía: (más )?yogur griego/ }).waitFor();
    assert.deepEqual(await pg.evaluate(() => window.__lcApp.state.config.personas[3].excluye), ['suplementos']);
    // Porciones: la línea de cómo prepararlo en «Para cocinar»
    await pg.locator('[data-fk^="porciones"]').first().click();
    await dialogo(pg).getByText('Almuerzo', { exact: true }).first().click();
    assert.ok((await dialogo(pg).locator('.porc-cocinar .porc-prep').count()) > 0);
    await pg.keyboard.press('Escape');
    // Presupuesto: elige el menú más variado que cabe; la lista dice si cabe
    await pg.locator('[data-fk="nav-ajustes"]').click();
    // Las filas dicen cómo está cada cosa: el presupuesto con el costo de la semana; sin edad, «adulto».
    assert.match(await pg.locator('[data-fk="fila-presupuesto"]').innerText(), /Sin tope · esta semana ~\$[\d.]+/);
    assert.ok(await pg.locator('.fila-persona, .persona-fila', { hasText: /adult[oa]/ }).count() > 0);
    await pg.locator('[data-fk="fila-presupuesto"]').click();
    await dialogo(pg).locator('[data-fk="presupuesto-input"]').fill('100');
    await dialogo(pg).locator('[data-fk="presupuesto-guardar"]').click();
    await dialogo(pg).locator('.mensaje-linea', { hasText: 'de $20.000 en adelante' }).waitFor();
    await dialogo(pg).locator('[data-fk="presupuesto-input"]').fill('5.000.000');
    await dialogo(pg).locator('[data-fk="presupuesto-guardar"]').click();
    await pg.waitForFunction(() => window.__lcApp.state.config.presupuesto === 5000000);
    assert.equal(await pg.evaluate(() => window.__lcApp.state.config.menuInicial), 'variado');
    await pg.keyboard.press('Escape');
    await pg.locator('[data-fk="nav-lista"]').click();
    assert.match(await pg.locator('[data-fk="costo-presupuesto"]').textContent(), /^Cabe en tu presupuesto de \$5\.000\.000/);
    await pg.locator('[data-fk="compartir"]').first().click();
    assert.ok(!(await dialogo(pg).textContent()).includes('null'));
    await pg.keyboard.press('Escape');
    await cg.close();
    paso('guía de primer uso, menores sin polvos, cómo prepararlo, presupuesto y «Compartir» sin «null»');
  }

  // Cena salada caliente: el tipo de cena se elige en el editor, se fija y la tarjeta muestra la proteína primero
  {
    const { ctx: cs, page: ps } = await nuevaPagina();
    await ps.goto(URL);
    await ps.getByRole('button', { name: 'Ver el menú' }).click();
    await ps.getByRole('button', { name: /^Ma,/ }).click();
    await ps.locator('.tarjeta-dia .fila-editar').nth(2).click();
    await dialogo(ps).locator('.ranura-tipo').waitFor();
    await dialogo(ps).locator('[data-fk="op-cena-tipo-salada"]').click();
    await ps.waitForFunction(() => window.__lcApp.state.semana.dias.mar.cena.tipo === 'salada');
    await dialogo(ps).locator('[data-fk^="op-cena-pan-"][aria-pressed="true"]').waitFor();
    assert.deepEqual(await ps.evaluate(() => window.__lcApp.state.semana.fijadas.mar), ['cena.tipo']);
    assert.equal(await dialogo(ps).locator('[data-fk^="op-cena-base-"]').count(), 0, 'sin las ranuras del tazón');
    await ps.keyboard.press('Escape');
    await dialogo(ps).waitFor({ state: 'detached' });
    assert.match(await ps.locator('[data-fk="fila-mar-cena"] .fila-parte.principal .fila-etiqueta').innerText(), /Proteína/);
    assert.match(await ps.locator('[data-fk="fila-mar-cena"] .fila-titulo-texto').innerText(), /^Cena salada/);
    // Cenas del hogar en Ajustes: salada martes, jueves y sábado (el martes ya estaba fijado)
    await ps.locator('[data-fk="nav-ajustes"]').click();
    await ps.locator('[data-fk="fila-cenas"]').click();
    await dialogo(ps).locator('[data-fk="cenas-algunas"]').click();
    await ps.waitForFunction(() => window.__lcApp.state.config.cenas === 'algunas');
    // Cada opción dice cuánto costaría la semana
    await ps.waitForFunction(() => /\$|igual/.test(document.querySelector('[data-fk="cenas-costo-salada"]')?.textContent ?? ''), null, { timeout: 30000 });
    // La elegida dice el total; las demás, la diferencia frente a ella.
    assert.match(await dialogo(ps).locator('[data-fk="cenas-costo-algunas"]').innerText(), /^≈ \$[\d.]+ a la semana$/);
    assert.match(await dialogo(ps).locator('[data-fk="cenas-costo-salada"]').innerText(), /^(\$[\d.]+ (más|menos) a la semana|≈ igual que la elegida)$/);
    assert.deepEqual(await ps.evaluate(() => ['jue', 'sab'].map((d) => window.__lcApp.state.semana.dias[d].cena.tipo)), ['salada', 'salada']);
    await ps.keyboard.press('Escape');
    // Ficha de la soya en la lista: cómo es, dónde se consigue y el precio estimado
    await ps.locator('[data-fk="nav-lista"]').click();
    const soya = ps.getByText('Soya texturizada (seca)').first();
    if (await soya.count()) {
      await soya.click();
      await dialogo(ps).locator('[data-fk="ficha-guia"]').waitFor();
      assert.equal(await dialogo(ps).locator('[data-fk="ficha-estimado"]').count(), 1);
      await ps.keyboard.press('Escape');
    }
    await cs.close();
    paso('cena salada caliente: tipo de cena en el editor, rótulo en la tarjeta, cenas del hogar en Ajustes y ficha de la soya');
  }

  // Almacenamiento lleno: el aviso de que no se guarda no lo tapa el del cambio
  {
    const { ctx: cl, page: pl } = await nuevaPagina();
    await pl.goto(URL);
    await pl.getByRole('button', { name: 'Ver el menú' }).click();
    await pl.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('lleno'); }; });
    await pl.locator('[data-fk="nav-ajustes"]').click();
    await pl.locator('[data-fk="fila-menu"]').click();
    await pl.locator('[data-fk="modo-economico"]').click();
    await pl.locator('.aviso', { hasText: 'no deja guardar' }).waitFor();
    assert.ok(await pl.locator('.aviso button', { hasText: 'Deshacer' }).isVisible());
    await cl.close();
    paso('sin espacio para guardar: se avisa y se puede deshacer');
  }

  // Ficha de una persona: escribir el nombre y tocar la edad (o la flecha) no pierde el toque.
  {
    const { ctx: cf, page: pf } = await nuevaPagina({ hasTouch: true, isMobile: true });
    await pf.goto(URL);
    await pf.locator('.persona-fila:not(.fila-ajuste)').nth(1).click();
    await pf.locator('[role="dialog"] [data-fk^="nombre-"]').fill('Tomás');
    await pf.locator('[role="dialog"] [data-fk^="anios-"]').tap();
    await pf.waitForFunction(() => document.activeElement?.dataset?.fk?.startsWith('anios-'));
    await pf.keyboard.type('6');
    await pf.keyboard.press('Tab');
    await pf.waitForFunction(() => window.__lcApp.hogar()[1].anios === 6);
    assert.equal(await pf.evaluate(() => window.__lcApp.hogar()[1].nombre), 'Tomás');
    await pf.locator('[role="dialog"] [data-fk^="nombre-"]').fill('Tomás José');
    await pf.locator('[role="dialog"] button[aria-label*="iguiente"]').first().tap();
    await pf.locator('[role="dialog"]', { hasText: '3 de' }).waitFor();
    await pf.waitForFunction(() => window.__lcApp.hogar()[1].nombre === 'Tomás José', null, { timeout: 3000 });
    await cf.close();
    paso('ficha de una persona: nombre y luego edad o «siguiente» sin perder el toque');
  }

  // Presupuesto que no alcanza: la hoja marca el menú de ahora y ofrece aplicarlo; la lista trae el atajo.
  {
    const { ctx: cq, page: pq } = await nuevaPagina({});
    await pq.goto(URL);
    const verMenu = pq.getByRole('button', { name: 'Ver el menú' });
    if (await verMenu.count()) await verMenu.click();
    if (await pq.locator('[data-fk="guia-cerrar"]').count()) await pq.locator('[data-fk="guia-cerrar"]').click();
    // Ajustes: «Restablecer» plegado; la persona sin nombre invita a ponerlo.
    await pq.locator('[data-fk="nav-ajustes"]').click();
    assert.equal(await pq.locator('[data-fk="rest-todo"]').isVisible(), false, '«Restablecer todo» va plegado');
    assert.match(await pq.locator('.persona-fila').first().innerText(), /falta nombre/);
    await pq.locator('[data-fk="nav-menu"]').click();
    // Teléfono: la nota de la semana sigue en la línea del título (sin «Imprimir» en la cabecera).
    const tB = await pq.locator('.menu-titulo').boundingBox(); const iB = await pq.locator('[data-fk="insignia-semana"]').boundingBox();
    assert.ok(iB.y < tB.y + tB.height, `la insignia bajó de línea: título ${tB.y}–${tB.y + tB.height}, insignia ${iB.y}`);
    await pq.locator('[data-fk="nav-ajustes"]').click();
    await pq.locator('[data-fk="fila-presupuesto"]').click();
    const d = pq.locator('[role="dialog"]');
    assert.match(await d.locator('.presupuesto-modos li', { has: pq.locator('[data-fk="presupuesto-ahora"]') }).innerText(), /Variado/);
    const barato = Number((await d.locator('.presupuesto-modos li').last().locator('.presupuesto-cifra').innerText()).replace(/\D/g, ''));
    await d.locator('[data-fk="presupuesto-input"]').fill(String(barato + 1000));
    await d.locator('[data-fk="presupuesto-guardar"]').click();
    assert.match(await d.locator('[data-fk="presupuesto-bajaria"]').innerText(), /bajaría/);
    await pq.keyboard.press('Escape');
    await pq.locator('[data-fk="nav-lista"]').click();
    if (await pq.locator('[data-fk="semana-actual"]').count()) await pq.locator('[data-fk="semana-actual"]').click();
    await pq.locator('[data-fk="atajo-que-quepa"]').click();
    await pq.locator('[data-fk="atajo-que-quepa"]').waitFor({ state: 'detached' });
    assert.doesNotMatch(await pq.locator('.costo-linea').innerText(), /se pasa/);
    // Editor de la cena: «no combina», como la leyenda.
    await pq.locator('[data-fk="nav-menu"]').click();
    await pq.locator('.fila-comida', { hasText: 'Cena' }).first().click();
    assert.doesNotMatch(await pq.locator('[role="dialog"]').innerText(), /bloqueada/);
    await cq.close();
    paso('presupuesto: el menú de ahora, «Aplicar a esta semana» y el atajo «Que quepa» en la lista');
  }

  // Almuerzos compatibles: tras cambiar la proteína, ningún plato va marcado por error; todos dicen su precio
  // («≈ igual» si casi no cambia) y «Más baratos» los ordena de menor a mayor.
  {
    const { ctx: ce, page: pe } = await nuevaPagina({});
    await pe.goto(URL);
    const verMenu = pe.getByRole('button', { name: 'Ver el menú' });
    if (await verMenu.count()) await verMenu.click();
    if (await pe.locator('[data-fk="guia-cerrar"]').count()) await pe.locator('[data-fk="guia-cerrar"]').click();
    await pe.locator('[data-fk$="-almuerzo"][data-fk^="fila-"]').first().click();
    const d = pe.locator('[role="dialog"]');
    const otraProt = d.locator('[data-fk^="op-almuerzo-proteina-"][aria-pressed="false"].estado-ok').first();
    await otraProt.click();
    await d.locator('[data-fk="cambiar-plato"]').click();
    const actual = (await d.locator('.plato-actual-info strong').innerText()).trim();
    const marcados = await d.locator('.chip-plato[aria-pressed="true"] .chip-nombre').allInnerTexts();
    assert.ok(marcados.length <= 1, `platos marcados: ${marcados.join(', ')}`);
    if (marcados.length) assert.equal(marcados[0].trim().toLowerCase(), actual.toLowerCase(), 'el plato marcado es el de ahora');
    const sinPrecio = await d.locator('.selector-platos .chip-plato[aria-pressed="false"]:not(:has(.chip-costo))').count();
    assert.equal(sinPrecio, 0, 'todo plato no elegido dice su precio');
    await d.locator('[data-fk="orden-platos-precio"]').click();
    const valor = (t) => (t.startsWith('≈') ? 0 : (t.startsWith('+') ? 1 : -1) * Number(t.replace(/\D/g, '')));
    const precios = (await d.locator('.selector-platos').first().locator('.chip-costo').allInnerTexts()).map(valor);
    assert.deepEqual(precios, [...precios].sort((x, y) => x - y), `orden por precio: ${precios.join(' ')}`);
    await ce.close();
    paso('almuerzos compatibles: sin plato marcado por error, todos con precio y orden «Más baratos»');
  }

  // Impresión: la lista cabe en 2 hojas A4 y sin «Otras cosas» vacía; el menú tiene su botón de imprimir.
  {
    const { ctx: ci, page: pi } = await nuevaPagina({ viewport: { width: 1280, height: 860 } });
    await pi.goto(URL);
    const verMenu = pi.getByRole('button', { name: 'Ver el menú' });
    if (await verMenu.count()) await verMenu.click();
    await pi.locator('[data-fk="imprimir-menu"]').click();
    await pi.locator('[role="dialog"]').waitFor();
    await pi.keyboard.press('Escape');
    await pi.locator('[data-fk="nav-lista"]').click();
    await pi.emulateMedia({ media: 'print' });
    assert.equal(await pi.locator('.categoria.sin-extras').isVisible(), false, '«Otras cosas» vacía no se imprime');
    const pdf = (await pi.pdf({ format: 'A4' })).toString('latin1');
    const hojas = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length;
    assert.ok(hojas >= 1 && hojas <= 2, `la lista impresa ocupa ${hojas} hojas`);
    await ci.close();
    paso(`impresión: la lista en ${hojas} hojas A4; «Imprimir menú» en el menú`);
  }

  // Capturas: escritorio y modo oscuro
  for (const [nombre, opts] of [
    ['menu-1280-claro', { viewport: { width: 1280, height: 860 } }],
    ['menu-1280-oscuro', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }],
    ['menu-390-oscuro', { colorScheme: 'dark' }],
  ]) {
    const { ctx: c2, page: p2 } = await nuevaPagina(opts);
    await p2.goto(URL);
    await p2.getByRole('button', { name: 'Ver el menú' }).click();
    await p2.getByRole('heading', { name: /Semana del/ }).waitFor();
    await p2.screenshot({ path: join(SHOTS, `${nombre}.png`) });
    if (nombre === 'menu-1280-claro') {
      // «Toda la semana»: si hay polvos, dice cómo se toman (como la tarjeta del teléfono).
      if (await p2.locator('.tira-fijos', { hasText: /Proteína vegetal|Bebida proteica/ }).count()) {
        assert.match(await p2.locator('.tira-fijos').innerText(), /sin calentar/);
      }
      await p2.locator('.fila-comida', { hasText: 'Cena' }).click();
      await p2.locator('[role="dialog"]').waitFor();
      await p2.screenshot({ path: join(SHOTS, 'editor-1280-claro.png') });
      await p2.keyboard.press('Escape');
      // Ajustes en escritorio: índice a la izquierda y detalle a la derecha (sin hoja)
      await p2.locator('[data-fk="nav-ajustes"]').click();
      await p2.locator('.ajustes-md .persona').first().waitFor();
      // «Ajustes» y su primera sección, separados.
      const sep = await p2.evaluate(() => document.querySelector('main h2').getBoundingClientRect().top - document.querySelector('main h1').getBoundingClientRect().bottom);
      assert.ok(sep >= 8, `«Ajustes» pegado a su primera sección (${sep} px)`);
      await p2.screenshot({ path: join(SHOTS, 'ajustes-1280-claro.png') });
      await p2.locator('[data-fk="fila-menu"]').click();
      await p2.locator('.ajuste-detalle [data-fk="modo-variado"][aria-pressed="true"]').waitFor();
      assert.equal(await p2.locator('[role="dialog"]').count(), 0);
      assert.equal(await p2.locator('[data-fk="fila-menu"]').getAttribute('aria-current'), 'true');
      await p2.screenshot({ path: join(SHOTS, 'ajustes-menu-1280-claro.png') });
      await p2.locator('.persona-fila:not(.persona-fila-nueva):not(.fila-ajuste)').first().click();
      await p2.locator('.ajustes-md .persona').first().waitFor();
      // Vista sencilla: las calorías dicen de dónde salen y, al abrirlas, la calculadora va primero.
      const kcalSum = p2.locator('.ajustes-md [data-fk^="kcal-plegable-"]').first();
      assert.match(await kcalSum.textContent(), /1\.900 al día · de referencia: calcúlalas/);
      await kcalSum.click();
      const orden = await p2.locator('.ajustes-md .plegable-kcal').first().evaluate((d) => {
        const c = d.querySelector('.calculadora'); const f = d.querySelector('.kcal-fila');
        return !!(c && f && (c.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING));
      });
      assert.ok(orden, 'la calculadora antes del ajuste a mano');
      // Una sola barra: título, secciones y deshacer en la misma fila.
      const yT = await p2.locator('.barra-titulo').boundingBox(); const yN = await p2.locator('.nav-item').first().boundingBox();
      assert.ok(Math.abs((yT.y + yT.height / 2) - (yN.y + yN.height / 2)) < 12, 'título y secciones en la misma fila');
      // Lista: el costo empieza cerrado; «No, gracias» oculta la sugerencia de menú más barato.
      await p2.locator('[data-fk="nav-lista"]').click();
      // Nada tapa el borde de abajo del selector de semana (la franja de progreso deja espacio).
      const selB = await p2.locator('.selector-semana').boundingBox(); const frB = await p2.locator('.franja-lista').boundingBox();
      assert.ok(frB.y - (selB.y + selB.height) >= 12, `espacio bajo el selector: ${frB.y - (selB.y + selB.height)}`);
      await p2.locator('[data-fk="menu-lista"]').click();
      assert.equal(await p2.locator('[role="dialog"]', { hasText: 'Ir de compras' }).count(), 0, '«Ir de compras» no se repite en Más acciones');
      await p2.keyboard.press('Escape');
      assert.equal(await p2.locator('.costo-come').isVisible(), false);
      await p2.locator('[data-fk="costo-resumen"]').click();
      if (await p2.locator('[data-fk="ahorro-no"]').count()) {
        await p2.locator('[data-fk="ahorro-no"]').click();
        await p2.locator('[data-fk="costo-ahorro"]').waitFor({ state: 'detached' });
      }
      // Menú: la próxima semana, para consultar
      await p2.locator('[data-fk="nav-menu"]').click();
      // Con la guía de primer uso a la vista no sale; se cierra.
      assert.equal(await p2.locator('[data-fk="ver-proxima"]').count(), 0);
      await p2.locator('[data-fk="guia-cerrar"]').click();
      // Guardar la semana desde el menú (de jueves a domingo): la hoja de semanas guardadas, y luego lo dice.
      await p2.locator('[data-fk="guardar-desde-menu"]').click();
      await p2.locator('[role="dialog"] [data-fk="guardar-semana"]').click();
      await p2.locator('.aviso', { hasText: 'Semana guardada' }).waitFor();
      await p2.keyboard.press('Escape');
      await p2.locator('[data-fk="ver-guardadas"]', { hasText: 'Guardada como' }).waitFor();
      await p2.locator('[data-fk="ver-proxima"]').click();
      await p2.locator('[role="dialog"] [data-fk="proxima-dom"]').waitFor();
      assert.equal(await p2.locator('[role="dialog"] .proxima-dia').count(), 7);
      await p2.locator('[data-fk="proxima-lista"]').click();
      await p2.locator('[data-fk="semana-proxima"][aria-pressed="true"]').waitFor();
      // Poner nombres desde Porciones: se guardan y la hoja ya los usa.
      await p2.locator('[data-fk="nav-menu"]').click();
      await p2.locator('[data-fk="porciones-dia"]').click();
      await p2.locator('[data-fk="poner-nombres"]').click();
      await p2.locator('[data-fk="nombre-porc-1"]').fill('Ana');
      await p2.locator('[data-fk="guardar-nombres"]').click();
      await p2.locator('[role="dialog"] [data-fk="porciones-nombres"]').waitFor({ state: 'detached' });
      await p2.locator('[role="dialog"]', { hasText: 'Ana' }).waitFor();
      await p2.keyboard.press('Escape');
    }
    await c2.close();
  }
  paso('capturas a 390 y 1.280 px, claro y oscuro; Ajustes en escritorio con índice y detalle');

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

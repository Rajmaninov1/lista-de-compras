#!/usr/bin/env node
// Solo desarrollo: genera los íconos PNG de la app instalable (public/icons/) a partir del diseño de
// public/favicon.svg, con el Chromium de Playwright. node tools/iconos.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright instalado globalmente (como la prueba de humo).
const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const DIR = join(dirname(fileURLToPath(import.meta.url)), '../public/icons');
// Esquinas redondeadas («any») o cuadrado lleno con el dibujo dentro de la zona segura (maskable, Apple).
const svg = (lleno, escala) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${lleno ? 0 : 14}" fill="#1f7a4d"/>
  <g transform="translate(32 32) scale(${escala}) translate(-32 -32)">
    <circle cx="32" cy="32" r="18" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="32" r="7" fill="#fff"/>
  </g></svg>`;
const ICONOS = [
  ['icon-192.png', 192, svg(false, 1)],
  ['icon-512.png', 512, svg(false, 1)],
  ['icon-maskable-512.png', 512, svg(true, 0.8)],
  ['apple-touch-icon.png', 180, svg(true, 0.9)],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [nombre, px, s] of ICONOS) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<html><body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${px}" height="${px}" `)}</body></html>`);
  writeFileSync(join(DIR, nombre), await page.screenshot({ omitBackground: true }));
}
await browser.close();
console.log('íconos escritos en public/icons');

// Sin conexión e instalable: el service worker guarda todos los archivos del sitio y el manifiesto es válido.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { archivosPrecarga, listaEnSw } from '../tools/precarga.mjs';

test('sw.js guarda todos los archivos de public/ (si falla: node tools/precarga.mjs)', () => {
  assert.deepEqual(listaEnSw(), archivosPrecarga());
});

test('manifiesto: nombre, inicio, pantalla completa e íconos que existen', () => {
  const m = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.start_url, '/');
  assert.equal(m.display, 'standalone');
  assert.ok(m.name && m.short_name.length <= 12);
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === s && i.purpose === 'any'), s);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(new URL(`../public${i.src}`, import.meta.url)), i.src);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('rel="manifest"') && html.includes('apple-touch-icon'));
});

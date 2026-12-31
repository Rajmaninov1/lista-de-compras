#!/usr/bin/env node
// Solo desarrollo: escribe en public/sw.js la lista de archivos que se guardan para usar la app sin
// conexión (todo public/ menos _headers y el propio sw.js). node tools/precarga.mjs
// Correr después de añadir, quitar o renombrar archivos (la prueba tests/pwa.test.js avisa).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '../public');
const EXCLUIDOS = new Set(['_headers', 'sw.js']);

export function archivosPrecarga() {
  const out = [];
  const rec = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) rec(p);
      else if (!EXCLUIDOS.has(relative(PUBLIC, p))) out.push(`/${relative(PUBLIC, p).split('\\').join('/')}`);
    }
  };
  rec(PUBLIC);
  return ['/', ...out.sort()];
}

export function listaEnSw() {
  const s = readFileSync(join(PUBLIC, 'sw.js'), 'utf8');
  const m = /\/\/ precarga:inicio\n([\s\S]*?)\s*\/\/ precarga:fin/.exec(s);
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const p = join(PUBLIC, 'sw.js');
  const lineas = archivosPrecarga().map((f) => `  '${f}',`).join('\n');
  writeFileSync(p, readFileSync(p, 'utf8').replace(/( *\/\/ precarga:inicio\n)[\s\S]*?( *\/\/ precarga:fin)/, `$1${lineas}\n$2`));
  console.log(`sw.js: ${archivosPrecarga().length} archivos`);
}

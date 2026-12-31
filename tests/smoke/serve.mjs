// Servidor estático mínimo que sirve public/ aplicando public/_headers (como Cloudflare Pages).
//   node tests/smoke/serve.mjs [puerto]   (por defecto 8787)

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '../../public');
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon',
};

// Interpreta el formato de _headers: una línea de patrón y líneas indentadas «Nombre: valor».
async function leerHeaders() {
  const reglas = [];
  let actual = null;
  for (const linea of (await readFile(join(PUBLIC, '_headers'), 'utf8')).split('\n')) {
    if (!linea.trim() || linea.trim().startsWith('#')) continue;
    if (/^\s/.test(linea)) {
      const i = linea.indexOf(':');
      actual?.headers.push([linea.slice(0, i).trim(), linea.slice(i + 1).trim()]);
    } else {
      actual = { patron: linea.trim(), headers: [] };
      reglas.push(actual);
    }
  }
  return reglas;
}

const coincide = (patron, ruta) => new RegExp(`^${patron.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(ruta);

export async function iniciar(puerto = 8787) {
  const reglas = await leerHeaders();
  const server = createServer(async (req, res) => {
    let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = normalize(join(PUBLIC, ruta));
    if (!archivo.startsWith(PUBLIC) || ruta.includes('_headers')) { res.writeHead(404); res.end(); return; }
    try {
      const st = await stat(archivo);
      if (!st.isFile()) throw new Error('no es archivo');
      for (const r of reglas) if (coincide(r.patron, ruta)) for (const [k, v] of r.headers) res.setHeader(k, v);
      res.setHeader('Content-Type', TIPOS[extname(archivo)] || 'application/octet-stream');
      res.writeHead(200);
      res.end(await readFile(archivo));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('No encontrado');
    }
  });
  await new Promise((ok) => server.listen(puerto, '127.0.0.1', ok));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.argv[2]) || 8787;
  await iniciar(puerto);
  console.log(`Sirviendo public/ en http://127.0.0.1:${puerto}/`);
}

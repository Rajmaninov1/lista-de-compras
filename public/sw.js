// Service worker: la app funciona sin conexión (en el supermercado sin señal) y se puede instalar.
// Todo vive en el navegador (localStorage), así que basta con guardar los archivos del sitio.
// Estrategia: primero la red, con un límite de espera; si no responde, lo guardado. Cada respuesta buena
// actualiza lo guardado, así una publicación nueva llega en la siguiente visita con conexión.
// ARCHIVOS lo escribe tools/precarga.mjs (una prueba comprueba que esté al día).

const CACHE = 'lc-v1';
const ESPERA_MS = 4000;
const ARCHIVOS = [
  // precarga:inicio
  '/',
  '/css/styles.css',
  '/favicon.svg',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/index.html',
  '/js/core/calorias.js',
  '/js/core/combos.js',
  '/js/core/compat.js',
  '/js/core/config-share.js',
  '/js/core/costs.js',
  '/js/core/despensa.js',
  '/js/core/envases.js',
  '/js/core/exclusiones.js',
  '/js/core/household.js',
  '/js/core/informe.js',
  '/js/core/medidas.js',
  '/js/core/menu-lectura.js',
  '/js/core/menu.js',
  '/js/core/nutrition.js',
  '/js/core/persona-dia.js',
  '/js/core/portions-text.js',
  '/js/core/portions.js',
  '/js/core/preparacion.js',
  '/js/core/presupuesto.js',
  '/js/core/recommend.js',
  '/js/core/score.js',
  '/js/core/share-text.js',
  '/js/core/shopping.js',
  '/js/core/state.js',
  '/js/core/storage.js',
  '/js/core/thresholds.js',
  '/js/core/week.js',
  '/js/data/breakfast.js',
  '/js/data/cantidades.js',
  '/js/data/dinner.js',
  '/js/data/exclusiones.js',
  '/js/data/foods-base.js',
  '/js/data/foods-nutrientes.js',
  '/js/data/foods.js',
  '/js/data/lunches.js',
  '/js/data/medidas.js',
  '/js/data/menus.js',
  '/js/data/nombres-cortos.js',
  '/js/data/nutrients.js',
  '/js/data/precios-info.js',
  '/js/data/precios.js',
  '/js/data/preparacion.js',
  '/js/data/purchase.js',
  '/js/data/targets.js',
  '/js/data/verduras.js',
  '/js/main.js',
  '/js/ui/config-share-view.js',
  '/js/ui/detalle.js',
  '/js/ui/dom.js',
  '/js/ui/informe-view.js',
  '/js/ui/meal-editor.js',
  '/js/ui/menu-print.js',
  '/js/ui/menu-share-view.js',
  '/js/ui/menu-view.js',
  '/js/ui/onboarding.js',
  '/js/ui/score-view.js',
  '/js/ui/semana-selector.js',
  '/js/ui/settings-view.js',
  '/js/ui/share.js',
  '/js/ui/sheet.js',
  '/js/ui/shopping-view.js',
  '/js/ui/toast.js',
  '/manifest.webmanifest',
  // precarga:fin
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function guardado(req) {
  const cache = await caches.open(CACHE);
  return (await cache.match(req, { ignoreSearch: true }))
    ?? (req.mode === 'navigate' ? cache.match('/index.html') : undefined);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const red = fetch(req);
    // La copia se actualiza aunque la red llegue después del límite (ya se respondió con lo guardado): el
    // waitUntil se registra ahora, mientras dura el evento, y la copia se toma antes de que la página lea la
    // respuesta. Si la red falla, no hay nada que actualizar (y el error no queda sin atender).
    e.waitUntil(red.then(async (res) => {
      if (!res.ok || res.type !== 'basic') return;
      const copia = res.clone();
      await (await caches.open(CACHE)).put(req.mode === 'navigate' ? '/index.html' : req, copia);
    }).catch(() => {}));
    let espera;
    const limite = new Promise((resolve) => { espera = setTimeout(resolve, ESPERA_MS, null); });
    try {
      const res = await Promise.race([red, limite]);
      if (res) return res;
      // La red tarda: lo guardado si lo hay; si no, se sigue esperando a la red.
      return (await guardado(req)) ?? (await red);
    } catch {
      const g = await guardado(req);
      if (g) return g;
      throw new Error('sin conexión y sin copia guardada');
    } finally {
      clearTimeout(espera);
    }
  })());
});

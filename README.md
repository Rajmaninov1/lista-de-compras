# Menú y lista de compras

Sitio web estático (HTML + CSS + JavaScript con módulos ES, sin paso de compilación) que parte de un plan semanal de alimentación y permite:

- intercambiar ingredientes del desayuno, el almuerzo y la cena;
- ver qué alternativas combinan con lo elegido ese día (bloqueos en ambas direcciones);
- calificar cada día y la semana (A–E) con 28 nutrientes, sin mostrar cifras nutricionales;
- recibir recomendaciones («Sugerido», «Mejora tu semana», «Optimizar día») que no repiten el mismo almuerzo ni la misma proteína en la semana;
- empezar cada semana con un menú variado (desayuno y cena rotan entre 2–3 opciones con notas altas), uno económico (ajuste propio de este hogar en `public/js/data/economico.js`) o uno muy económico (propuesto con `npm run muy-economico` y ajustado por el hogar), según el ajuste «Menú inicial». El plan original del PDF ya no se ofrece, pero sigue siendo la referencia interna de los umbrales;
- generar la lista de compras semanal según el hogar (personas, calorías y género).

Todo se guarda en el navegador (`localStorage`) y el menú y la lista se reinician cada lunes a las 3:00 a. m. (hora del dispositivo).

## Despliegue en Cloudflare Pages

1. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git** y elige este repositorio.
2. Configuración de compilación:
   - **Framework preset:** None
   - **Build command:** *(vacío)*
   - **Build output directory:** `public`
   - **Production branch:** `main`
3. Guarda y despliega. El archivo `public/_headers` aplica la CSP y `Cache-Control: no-cache`.
4. Para verificar las cabeceras después del despliegue: `curl -I https://<tu-proyecto>.pages.dev/`.

## Desarrollo

Requiere Node ≥ 20. No hay dependencias.

```bash
npm test            # pruebas unitarias (node --test)
npm run serve       # sirve public/ en http://127.0.0.1:8787 aplicando _headers
npm run diagnostico # márgenes, estados ✅/🟡/🔒 y notas del menú por defecto
npm run smoke       # prueba de humo en Chromium (ver abajo)
npm run rotacion    # regenera public/js/data/rotation.js (menú inicial variado)
```

### Prueba de humo

`npm run smoke` usa el Playwright instalado globalmente (≥ 1.45, por `page.clock`); no se instala en el proyecto. Se resuelve con `createRequire` desde `npm root -g`. Si no lo tienes: `npm i -g playwright@1.63 && npx playwright install chromium`. Las capturas quedan en `screenshots/` (ignorado por git).

### Datos nutricionales

- Alimentos genéricos: **USDA FoodData Central, SR Legacy (2018-04)**. `tools/usda-extract.mjs` lee `public/js/data/foods-base.js` (escrito a mano, con el código `fdc` y la descripción literal de cada registro) y genera `public/js/data/foods-nutrientes.js`. Se detiene si una descripción no coincide o si falta un nutriente sin fuente declarada en `completar`.
- Productos de marca (proteína vegetal, bebida de almendras en polvo, granola): valores de su etiqueta; los nutrientes no declarados se estiman con un análogo de USDA y quedan anotados en `estimados`.

Para regenerar los nutrientes, descarga el CSV de SR Legacy desde <https://fdc.nal.usda.gov/download-datasets> y descomprímelo en `tools/usda-data/sr_legacy/` (ignorado por git), y luego:

```bash
npm run usda
```

## Estructura

```
public/            sitio publicado (Cloudflare Pages)
  js/data/         catálogo: alimentos, comidas, ítems de compra, nutrientes, metas
  js/core/         lógica pura (porciones, compatibilidad, nota, recomendaciones, lista, semana, almacenamiento, estado)
  js/ui/           vistas e interacción
tests/             pruebas unitarias, diagnóstico y prueba de humo
tools/             extractor de USDA (solo desarrollo)
```

Las cantidades y la nota se calculan según el número de personas, las calorías diarias y el género de cada una (adultos). No contempla embarazo ni lactancia.

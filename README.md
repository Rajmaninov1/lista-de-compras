# Menú y lista de compras

Sitio web estático (HTML + CSS + JavaScript con módulos ES, sin paso de compilación) que arma el menú semanal con reglas por categoría de alimento y permite:

- intercambiar ingredientes del desayuno, el almuerzo y la cena;
- ver qué alternativas combinan con lo elegido ese día (bloqueos en ambas direcciones);
- calificar cada día y la semana (A–E) con 28 nutrientes, sin mostrar cifras nutricionales;
- recibir recomendaciones («Sugerido», «Mejora tu semana», «Optimizar día») que no repiten el mismo almuerzo ni la misma proteína en la semana;
- empezar cada semana con uno de tres menús por precio (ajuste «Menú inicial»), generados con las mismas reglas de salud y de práctica (`npm run menus`, ver «Reglas»): **Variado** (mejor nota y más variedad; el costo solo desempata), **Económico** (el más barato con algo más de variedad) y **Muy económico** (el más barato);
- elegir cómo se reparten las kcal del día entre desayuno, almuerzo y cena (ajuste «Reparto de las comidas»);
- generar la lista de compras semanal según el hogar (personas, calorías y género);
- compartir el menú con las porciones por WhatsApp (botón de compartir junto a la semana, o «Compartir por WhatsApp» en la tabla de porciones): toda la semana o un día, con las cantidades de cada persona en peso cocido (lo que se come), ordenadas para leer en el teléfono: por comida, primero lo igual para todos y luego lo de cada persona (las que comen igual, juntas y con su nombre), quién come fuera, la energía del día y la creatina de quien la usa; abre WhatsApp con el mensaje listo (enlace wa.me) o lo copia (`public/js/core/portions-text.js`).
- pasar los ajustes a otro dispositivo (Ajustes → «Exportar» / «Importar», arriba de todo; importar también desde la bienvenida): «Exportar» da un código corto «LC2.….» (los datos comprimidos con deflate, unos 1.500 caracteres) para copiar, o un mensaje de tres líneas con el código al final para compartir; al importar sirve el código solo o el mensaje completo, aunque la app de mensajería lo parta en líneas (el punto final indica si llegó entero; los códigos «LC1.» antiguos se siguen leyendo). Lleva el menú (elecciones y fijados), el hogar, el menú inicial, el reparto, los alimentos excluidos y las preferencias. Al importar se eligen las partes; el menú se aplica a la semana vigente del otro dispositivo aunque venga de otra semana; las casillas de la lista no viajan (`public/js/core/config-share.js`).

La pestaña Menú muestra cada comida por partes (la ranura y su elección, con la proteína —o la base de la cena— resaltada) y con nombres cortos («Leche», «Bebida proteica»; el nombre completo queda en el editor, las porciones, WhatsApp y la lista: `public/js/data/nombres-cortos.js`). Lo que se repite los 7 días se muestra una sola vez («Toda la semana: …») y cada día solo lo que cambia (`public/js/core/menu-lectura.js`). La nota de cada día solo aparece en la tira de días cuando no es A o el día está por revisar; «Mejora tu semana» se oculta si no hay mejoras. «Porciones» va junto a «Optimizar», en el teléfono y en el panel del día de escritorio, y el enlace a los otros almuerzos compatibles, dentro del almuerzo. En escritorio el panel del día añade la energía de cada persona frente a su meta. Cada comida lleva «✎ Cambiar» (abre el editor). Hoy, la comida que toca por la hora lleva «Ahora» (y en el teléfono la pantalla baja hasta ella la primera vez); en la semana de escritorio se resalta en la fila de hoy, y la proteína o base de cada comida va en negrita. «Para mañana» dice lo que hay que dejar listo la víspera según el menú del día siguiente: remojar fríjoles o garbanzos secos y pasar a la nevera la carne o el pescado que se guarde congelado (`public/js/core/preparacion.js`). Con el día en A, «Optimizar» pasa a botón secundario y «Porciones» es el principal.

Las verduras se eligen sueltas y se combinan en la misma ranura (hasta 3): ya no hay opciones que sean mezclas fijas («Ensalada», «Verduras»). Lechuga, pepino, zanahoria y habichuela son verduras propias, y las selecciones guardadas con las mezclas de antes se convierten a sus verduras (`PARTES_VERDURA` en `public/js/data/verduras.js`).

En Ajustes, cada persona se resume en su fila con lo que cambia su menú («Mujer · 1.230 kcal · Vegetariano · almuerzo fuera Lu–Vi · creatina»), y la fila «No se come en todo el hogar» lista aparte lo de cada persona. La ficha lleva título y ‹ › también en escritorio; «Duplicar» y «Quitar del hogar» van al final, con texto; la edad es opcional; con peso y estatura, las kcal calculadas aparecen como una opción más junto a 1.500, 1.900 y 2.400; y «Uso de creatina» explica su dosis.

Ajustes es un índice: arriba «Pasar a otro dispositivo» (lo más usado en un hogar con varios teléfonos), luego «Personas del hogar», «Menú y comidas» (alimentos que no se comen, menú inicial, reparto), «Más información» («Cómo se calcula») y «Restablecer», con lo que hace cada botón. Cada fila muestra su valor actual y se abre en una hoja (móvil) o en el panel derecho (escritorio, ≥ 900 px); las opciones llevan su explicación siempre visible.

Todo se guarda en el navegador (`localStorage`) y el menú y la lista se reinician cada lunes a las 3:00 a. m. (hora del dispositivo). No hay servidor ni cuentas: para pasar el menú o la configuración a otro dispositivo se exporta y se importa como texto.

## Despliegue en Cloudflare Workers

El sitio se publica como archivos estáticos de un Worker, sin código de servidor. La configuración está en `wrangler.jsonc`: nombre del Worker, carpeta publicada (`public`) y `previews`, que Cloudflare exige para compilar las ramas.

1. En Cloudflare, en **Workers & Pages**, crea un Worker conectado a este repositorio (Workers Builds). El nombre debe ser el de `wrangler.jsonc`: `lista-de-compras`.
2. Configuración de compilación:
   - **Rama de producción:** `main`
   - **Comando de compilación:** *(vacío)*
   - **Comando de despliegue:** `npx wrangler deploy`
   - **Comando para las demás ramas:** `npx wrangler preview`
3. Cada push a `main` publica el sitio; en las demás ramas se crea una vista previa y el resultado sale como «Workers Builds» en el pull request.
4. El archivo `public/_headers` aplica la CSP y `Cache-Control: no-cache`. Para verificarlo después del despliegue: `curl -I https://lista-de-compras.<tu-subdominio>.workers.dev/`.

## Desarrollo

Requiere Node ≥ 20. No hay dependencias.

```bash
npm test            # pruebas unitarias (node --test)
npm run serve       # sirve public/ en http://127.0.0.1:8787 aplicando _headers
npm run diagnostico # márgenes, estados ✅/🟡/🔒 y notas de un menú inicial (MODO=economico npm run diagnostico)
npm run smoke       # prueba de humo en Chromium (ver abajo)
npm run menus       # regenera los tres menús por precio (public/js/data/menus.js); tarda varios minutos
```

Para ir más rápido, cada nivel se puede calcular por separado y en paralelo, y luego escribir:

```bash
node tools/gen-menus.mjs --nivel muy_economico
```

```bash
node tools/gen-menus.mjs --escribir
```

### Reglas

**Mezclas** (`public/js/core/menu.js`). La verdura del desayuno y del almuerzo, el pan o cereal del desayuno, el carbohidrato del almuerzo y la fruta del desayuno y de la cena son de selección múltiple, hasta 3 componentes: verduras en partes iguales de los gramos (cebollín y puerro acompañan con un peso de 0,3, uno por mezcla, y no van solos); pan, carbohidrato y fruta en partes iguales de las kcal (no se mezclan entre sí las dos avenas ni los panes de trigo). En una mezcla de frutas, las que se cuentan por unidades (guayaba, naranja, banano…) van en piezas, de a media. La selección se guarda como un solo valor con los componentes unidos por «+» en el orden del catálogo (`tomate+calabacin`, `arroz_integral+papa`); las mezclas fijas de antes (`tomate_calabacin`, `arroz_blanco_papa`, `quinua_arroz_integral`…) se traducen solas al cargar. El motor trata cada mezcla como una opción más: los cambios a un paso son cada componente solo, o marcar o desmarcar uno.

**Porciones por categoría** (`public/js/core/portions.js`). Cada opción trae una porción de referencia para un adulto de 1.900 kcal. Para cada persona, el objetivo de una comida es sus kcal × el reparto (30/40/30 por defecto). Verduras y hojas no cambian; la fruta y las proteínas cambian con √(kcal), las grasas o polvos poco más; el cereal, el pan o el tubérculo llenan lo que falta. Reglas prácticas: pan del desayuno ≥ ½ porción; almuerzo con mínimos servibles (carbohidrato, pescado de 120 g, carne de 120 g para hombres desde 1.600 kcal y 90 g para el resto, huevo, legumbre); avena de la cena ≥ 25 g; el desayuno absorbe lo que se pasan el almuerzo y la cena.

**Salud** (`public/js/data/targets.js`), para el hogar y para un panel de 1.200 a 3.000 kcal: cada día, proteína ≥ 25 % de las kcal (la nota empuja hacia 28–29 %), fibra (16 g por 1.000 kcal, entre 25 y 38 g), hierro, calcio, vitamina C, folato y omega-3 vegetal (ALA: 1,6 g H / 1,1 g M) al 90 % de su meta, grasa entre 20 y 35 % de las kcal (ideal de la nota 25–33 %; carbohidratos 38–55 %), grasa saturada < 10 %, con los tres repartos de Ajustes y los tres grupos de edad de adultos (19–50, 51–70 y 71 o más, con sus metas de hierro, calcio, vitamina D y B6; niños, adolescentes, embarazo y lactancia tienen sus propias metas, ver «Perfil de las personas»); kcal en ±7 % (las porciones mínimas prácticas no dejan menos con 1.200 kcal) y nota ≥ 97; cada semana, omega-3 (EPA + DHA) con media ≥ 250 mg/día y pescado graso al menos 2 días. El sodio incluye 2 g de sal de cocina por persona al día. La nota de la semana suma además la variedad de plantas (meta: 30 distintas), que no es obligatoria.

**Práctica y variedad**: cena de tazón lácteo con cereal de tazón (avena, granola u hojuelas de maíz; sin plátano ni mazorca) y topes de repetición por semana según el nivel (`tools/gen-menus.mjs`, `NIVELES`). Los polvos fortificados no tienen tope y pueden ir dos en una noche: sin ellos no se cubren los micronutrientes más difíciles. En Muy económico el precio manda sobre la variedad. Lo parecido no va en días seguidos.

**Costo**: lo que se consume en la semana, no paquetes enteros. En la app desempata entre mejoras parecidas de «Optimizar día» (`public/js/core/costs.js`) y se muestra en la lista de compras: arriba y en grande, lo que se paga en caja con paquetes enteros (sin lo marcado «Ya lo tengo»), y debajo lo que se come en la semana (≈ por persona al día); cada sección y cada producto muestran lo que se paga en caja. Los precios sin verificar se marcan; lo que dura varias semanas (la creatina) cuenta en caja solo lo de la semana («$21.000 esta semana») y su nota dice cuánto cuesta el envase entero (el frasco de 300 g, ~$150.000). La fuente de cada precio (sipsa, hogar o estimado) está en `PRECIO_FUENTE` (`public/js/data/precios.js`).

**Productos de referencia** (`PRODUCTOS`, `public/js/data/purchase.js`): el producto que compró el hogar donde importa la marca o la presentación (proteína vegetal y bebida de almendras Toning, colágeno ZOI, granola Toning, creatina Vitanas, corn flakes Kellogg's, conservas, panes, semillas…), con presentación corta, tienda, precio pagado y enlace: la página del producto cuando el hogar la dio, si no una búsqueda en Éxito o Mercado Libre. En la lista va en una línea («ZOI 510 g · D1 · $17.950») que abre el detalle; el enlace dice «Ver en D1» o «Buscar en Éxito» solo si es la tienda del precio y, si no, «Ficha en Toning» (`enlaceProducto`); sin búsqueda en una tienda distinta. La lista muestra la cantidad a comprar en primer plano y las notas debajo.

**Bienvenida** (`public/js/ui/onboarding.js`): la primera vez, «¿Quiénes comen en casa?» con la barra de arriba (título y deshacer) y sin la navegación inferior. Una línea dice qué hace la app y que el hogar cargado es un ejemplo. «Somos 1 · 2 · 3 · 4 · 5» deja el hogar con ese número de personas de una vez. Debajo, lo mismo que Ajustes (`vistaHogar` en `settings-view.js`): la lista de personas con su resumen y el detalle en una hoja (o a la derecha en escritorio), «No se come en todo el hogar», «Menú inicial» (en la bienvenida se aplica en el acto a esta semana, sin botón aparte) y «Cómo se calcula»; al final, la tarjeta para importar desde otro dispositivo. «Ver el menú» queda fijo abajo con el resumen del hogar. Lo que se cambia se guarda al momento y se puede deshacer.

**Tabla de porciones** (hoja «Porciones», `abrirPorciones` en `public/js/ui/menu-view.js`): una comida a la vez (Desayuno, Almuerzo, Cena o Total del día); el día de hoy abre en la comida que toca por la hora (antes de las 10:30 desayuno, hasta las 16:00 almuerzo, luego cena). Arriba, fijos al desplazar, la comida y «Todos» o una persona: con una persona se ve una lista en letra grande con su cantidad de cada alimento (o su total del día). La tabla usa letra de lectura y filas alternas; en móvil, con hasta 5 personas, cada alimento va en su línea y las cantidades debajo, una columna por persona, con los nombres fijos arriba. Los cambios para quien no come algo van justo debajo de la comida; las notas, plegadas al final. «Total» muestra las kcal de cada comida, la creatina y el total del día con sus macronutrientes. Con más de una persona, la última columna, «Para todos», suma lo de quienes comen en casa para cocinar de una vez (en el peso elegido; unidades sumadas: «10 uds.», «2 med.»; `cantidadTotal` en `portions-text.js`).

**Menú impreso** (`public/js/ui/menu-print.js`): «Compartir → Imprimir…» deja elegir entre «Solo la semana», «Semana y porciones» o un solo día, el peso de lo que se cocina (crudo o cocido) y si se añade la lista de compras al final. La semana va en una hoja horizontal para la nevera: días en columnas y comidas en filas, la proteína en negrita, lo que se repite toda la semana en una fila aparte y, en cada celda, lo que cambia para quien no come algo («↪ Persona 3: lentejas») y quién come fuera. Las porciones van dos días por página horizontal (con más de 4 personas, un día por página), sin la energía por comida; cada día lleva sus cambios por persona y las notas comunes van una sola vez al final. La hoja de la semana trae además la fila «La víspera» (lo que se deja listo cada día para el siguiente) y, abajo, un recuadro «Notas» con renglones que ocupa lo que sobre de la hoja; las porciones impresas llevan la columna «Para todos». Encabezado con la semana, el hogar (kcal de cada persona) y la fecha de impresión; sin notas A–E ni colores. Ctrl+P en la pestaña Menú imprime lo mismo con las últimas opciones (se arma en `beforeprint` dentro de `#impresion` y se quita en `afterprint`).

**Lista de compras** (`public/js/ui/shopping-view.js`): se agrupa por categoría o por tienda (`tiendaDe`: la del producto de referencia; si no, frutas y verduras en la plaza o el fruver y lo demás en el supermercado), con un índice arriba para saltar a cada sección; una sección completa se pliega sola y lleva ✓. «Ya lo tengo» marca lo que ya hay en casa: cuenta como hecho, no se suma a la caja y no se desmarca si la cantidad sube (se guarda como la casilla, con el valor `tengo`). «Tengo parte» aparece en lo que se compra en varios envases o unidades («2 bolsas de 510 g», «28 unidades»): se elige cuántos hay en casa y la lista pide solo lo que falta, y en caja cuenta solo eso (`semana.parte`; con «Ya lo tengo» manda la casilla). Cada artículo dice «Para qué es»: los días y las comidas que lo usan («Desayuno: lun a mié · Cena: viernes»). Al final, «Otras cosas»: lo que no sale del menú (café, jabón); se marca como lo demás, cuenta en el progreso, no suma al costo y se borra al empezar la semana siguiente (`semana.extras`; las de la próxima semana pasan cuando empieza). «Dividir en dos compras» (en «⋯», guardado en `config.dosCompras`) parte lo que se daña pronto (frutas, hojas, carne y pescado frescos; `esPerecible` en `core/shopping.js`) en la primera compra, con lo de lunes a miércoles, y la segunda, con lo de jueves a domingo, cada una con la cantidad que piden esos días; lo demás va entero en la primera. La fila de la segunda compra lleva el id `ítem@2`. De jueves a domingo se abre en la segunda. En el teléfono, Compartir e Imprimir son iconos junto al título, la tarjeta del costo es una línea que se abre al tocarla y «Ir de compras» (modo supermercado) está en la franja del progreso. «Compartir» pregunta si enviar toda la lista o solo lo que falta (sin lo marcado ni lo que hay en casa) y, con la compra dividida, cuál de las dos. En el índice, las secciones terminadas van al final, en verde y con «listo». Desde 1.100 px las secciones van en dos columnas. Al imprimir va en una sola columna, con una fila por artículo (casilla, nombre, cantidad y precio) y las notas y el producto debajo en letra pequeña; lo comprado sale tachado y lo que ya hay en casa dice «En casa». Lo que se compra por unidad (frutas, arepas, tortillas, huevos) aclara el peso por unidad que usa la app y el total («Unos 2,8 kg en total: unidades de ~100 g»); en las frutas con cáscara o semilla es el peso de la fruta entera, como se pesa y se paga en la tienda: la parte que se come (la de las porciones) más el desperdicio de USDA (`compra.factor` en `foods-base.js`), que también entra en el costo. La tarea semanal reemplaza un menú solo si el nuevo cuesta al menos un 3 % menos o el publicado ya no cumple. Precios: SIPSA del DANE de la semana × 1,23; lo que el SIPSA no cubre, precios del hogar (`tools/precios.mjs`).

**Vista sencilla** (`public/js/ui/detalle.js`, preferencia `detalles` en `lc:prefs`; Ajustes → «Cantidades y detalles»). Es la vista de quien llega por primera vez: las cantidades van en medidas de cocina (`core/medidas.js` con los gramos por taza, cucharada, palma, puñado, tajada o unidad de `data/medidas.js`: «¾ taza», «2 cdas.», «1 palma»; lo que se cuenta por piezas, en unidades) y los gramos se ven al tocar la cantidad. El menú se lee como platos (sin los rótulos «Proteína», «Hoja verde»…), la nota va en palabras («Bien», «Mejorable», «Revisar») en vez de letra y número, la bienvenida y la lista de personas no muestran calorías (quedan plegadas en la tarjeta de cada persona, bajo «Calorías») y la lista de compras oculta las notas técnicas («Se usan ~840 g», «Unos 2,7 kg en total…»). La hoja de porciones es igual en las dos vistas: arriba «Medidas de cocina | Gramos» (cambia la preferencia) y compartir; debajo la comida; luego «Para cocinar» (todo junto, en crudo) y «Para servir» (una tarjeta por persona, cocido). En gramos, cada tarjeta suma su energía (kcal y P · C · G) y aparece la pestaña «Total», con el día de cada persona frente a su meta. La tabla de alimentos × personas queda para el menú impreso. Quien ya usaba la app antes de este cambio sigue con detalles. Las cuentas no cambian: por dentro todo sigue en gramos exactos.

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
public/            sitio publicado (Cloudflare Workers)
  js/data/         catálogo: alimentos, comidas, ítems de compra, nutrientes, metas
  js/core/         lógica pura (porciones, compatibilidad, nota, recomendaciones, lista, semana, almacenamiento, estado)
  js/ui/           vistas e interacción
tests/             pruebas unitarias, diagnóstico y prueba de humo
tools/             generador de menús, precios (SIPSA) y extractor de USDA (solo desarrollo)
wrangler.jsonc     configuración del despliegue en Cloudflare Workers
```

Las cantidades y la nota se calculan según el número de personas y el perfil de cada una: calorías, género, edad (desde 4 años), embarazo o lactancia y, si entrena, una meta de proteína por peso.

**Perfil de las personas** (Ajustes):
- **Edad en años** (4 a 100): fija el grupo de metas (4–8, 9–13, 14–18, 19–50, 51–70, 71+, ingestas de referencia DRI). Sin ella se usa el grupo de adultos guardado. Niños de 4 a 13 años: almuerzo con mínimos de 60 g de carne y 80 g de pescado; sodio hasta 1.500 mg (4–8) o 1.800 mg (9–13).
- **Calculadora de calorías** (`public/js/core/calorias.js`): con edad, peso, estatura y actividad sugiere las kcal (Mifflin-St Jeor en adultos; energía estimada del IOM de 4 a 18 años). Objetivo de peso: bajar −15 % o subir +10 % (solo adultos fuera del embarazo y la lactancia). La sugerencia se aplica con un botón; las kcal siguen siendo editables.
- **Embarazo o lactancia** (mujeres de 14 a 50 años): metas de hierro (27 mg en el embarazo), folato, colina, vitamina C, zinc y omega-3 del embarazo o la lactancia; la calculadora suma 0, 340 o 452 kcal por trimestre o 330 kcal en la lactancia. Se cuenta el ácido fólico del suplemento prenatal (400 µg); el hierro se pide a la comida (un suplemento de hierro lo indica el médico).
- **Solo esta persona no come** (por persona; `public/js/core/persona-dia.js`): sin pescado, sin lácteos, sin huevo o vegetariano, solo para esa persona. El menú sigue siendo uno para todo el hogar; a esa persona se le cambia cada ranura con algo que no come: con mezcla queda lo permitido; si no, la opción permitida que deja su día más cerca de cumplir sus reglas (y, a igualdad, la más parecida en proteína y kcal; en el almuerzo nunca la misma legumbre dos veces). Si aún no cumple, hasta 4 cambios de una opción más en su plato. Sus porciones, nutrientes, reglas, nota, lista de compras y latas salen de ese día. El menú muestra cada cambio bajo la comida («↪ Ana: lentejas (como proteína) en vez de pechuga»), igual que la leyenda de la tabla de porciones y el texto para WhatsApp. El omega-3 de la semana no se le exige a quien no come pescado (su nota muestra la falta). Lo que se excluye para todo el hogar aparece marcado y sin cambiar. «Optimizar día», el panel de mejoras, el «Sugerido» y la reparación del menú comparan la nota menos 0,75 puntos por cada cambio de persona (`valorOptimizar`, `core/score.js`): con notas parecidas se prefiere el día que sirve el mismo plato a más personas (al introducirlo, en el menú económico de entonces con una persona vegetariana, de 23 a 15 cambios por semana con la misma nota). La nota que se muestra no lleva esa penalización.
- **Comidas fuera de casa**: por comida y día de la semana, lo que la persona no come en casa. Esa porción no se sirve (la tabla de porciones y el texto para WhatsApp dicen «fuera») ni se compra, y no abre latas; la nota y las reglas la cuentan como si fuera la del menú.
- **Meta de proteína por peso** (1,6, 1,8 o 2 g/kg, para quien entrena): la mayor entre la de las kcal y la del peso, sin pasar del 33 % de las kcal; sube los proteicos hasta 1,6 veces y la regla dura pide el 90 %.

**No se come en todo el hogar** (Ajustes → Menú y comidas; `public/js/data/exclusiones.js`): sin pescado, sin lácteos, sin huevo o vegetariano (sin carne ni pescado; con huevo y lácteos). La bebida proteica cuenta como lácteo, pescado y no vegetariana (suero y colágeno de pescado).
- Lo excluido no se ofrece en el editor ni lo eligen las mejoras, y un día que lo lleve no cumple.
- Aparecen alternativas solo con su exclusión: agua con proteína vegetal como base de la cena (sin lácteos), proteína vegetal adicional en lugar de la bebida proteica, fríjoles del calentado en el desayuno (sin huevo o sin lácteos) y legumbre como proteína del almuerzo (vegetariano).
- El menú inicial se repara para el hogar (`public/js/core/exclusiones.js`): cada ranura con algo excluido pasa a la opción que deja el día más cerca de cumplir las reglas (y con mejor nota), y después hasta 10 cambios de una opción, cada uno el que más acerca. El pescado permitido se conserva. Al activar una exclusión se reparan igual los días de la semana en curso (las ranuras cambiadas pierden el pin).
- Sin pescado no se exige la regla semanal de omega-3, pero la nota de la semana sigue mostrando que falta EPA y DHA.
- Con las exclusiones combinadas (por ejemplo vegetariano sin lácteos ni huevo), algún día de los menús económicos puede no cumplir: el día lo muestra y «Optimizar día» o el editor lo arreglan.

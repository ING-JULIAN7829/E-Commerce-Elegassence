# 06 · Detalle de perfume

Referencia: `design/desktop/03-detalle-desktop.png` y `16-detalle-100ml-envase-desktop.png` (mismo layout; en la 16 está seleccionado 100 ml con la sección de envase), y `design/movil/03` y `16`.
Una página estática por perfume: `/perfume/{id}/`, generada por el build (43 páginas).

## DE-01 Contenido (columna derecha en desktop)
1. Migas de pan: Inicio / Catálogo / {nombre}.
2. Etiqueta de categoría: "Fragancia masculina | femenina | unisex".
3. `<h1>` con el nombre del perfume precedido de la palabra **"Inspirado en"** en una línea pequeña encima (ver `00-constitucion.md` §6).
4. Precio del tamaño elegido (grande) + precio regular tachado. Debajo, el aviso CG-08.
5. Descripción (plantilla de `02-datos.md`).
6. **Elige el tamaño**: tres tarjetas seleccionables (30, 50, 100 ml) con precio y tachado. 30 ml por defecto (o el de `?tamano=`).
7. **Elige tu envase** (solo 50 y 100 ml): tarjetas con foto (marcador), nombre y nota "Incluido" o `+ $X`. El primero está preseleccionado. Para 30 ml se muestra una sola tarjeta (foto, nombre, "Incluido"; al hacer clic su foto va a la galería) y la nota "El tamaño de 30 ml se entrega en un solo envase."
8. Cantidad (− n +, de 1 a 10) y botón **Agregar al carrito**.
9. Botón secundario **Preguntar por WhatsApp**: abre `wa.me/{pedidos}?text=` con "Hola, quiero preguntar por {nombre} ({tamaño} ml)."
10. Nota: "Envíos nacionales. Pedido directo por WhatsApp."
11. **Notas de la fragancia**: tarjetas "Notas de salida", "Notas de corazón", "Notas de fondo" y "Duración: 6 a 8 horas." con la aclaración "Varía según la piel de cada persona." Si el perfume usa `notasUnica`, se muestra una sola tarjeta "Notas" con ese texto, más la de duración.

Columna izquierda: foto principal grande con **flechas anterior/siguiente** y **miniaturas** (una por foto, como en el diseño). Las fotos del perfume se detectan solas por nombre (`src/img/perfumes/{id}-1.webp`, `{id}-2.webp`, …; ver `AGREGAR-PERFUME.md`). Mientras un perfume no tenga fotos propias se usan las de `config.imagenesPerfumeDefecto` (tomadas de la carpeta de imágenes: por defecto Ébano, Azabache, Cristal y Esfera, en ese orden; la primera es la imagen de las tarjetas). La foto grande **nunca queda vacía**: muestra la foto del perfume o, solo mientras haya un envase elegido con clic, la foto de ese envase; las flechas, las miniaturas o cambiar de tamaño devuelven la foto del perfume.

## DE-02 Relacionados ("También te puede gustar")
Título: "También te" (300) + "puede gustar" (500). 4 tarjetas de perfume (modo "Desde $25.000"). Selección determinista, no aleatoria: puntaje = aromas compartidos + 1 si es la misma categoría; se excluye el propio perfume; desempate por `orden`.

## DE-03 Comportamiento
- Cambiar tamaño actualiza precio, tachado y la sección de envase (con el primer envase seleccionado).
- Agregar al carrito: línea `perfumeId + tamaño + envaseId`, con la cantidad elegida; toast "Agregado al carrito"; el contador sube.
- El precio mostrado es el de la tarjeta de tamaño (con descuento) y el tachado es el regular. El total que realmente se cobra se decide en el carrito (RN-04).
- `?tamano=50` preselecciona 50 ml.
- Si `disponible: false`: etiqueta "Agotado", controles de compra deshabilitados y botón de WhatsApp activo.

## DE-04 Móvil
- Una columna: galería (miniaturas en fila con scroll horizontal) → datos → relacionados en 2 columnas.
- Botón "Agregar al carrito" fijo abajo (barra pegajosa) cuando el botón original sale de pantalla. No debe tapar el contenido final.

## DE-05 SEO por página (lo escribe el build)
- `<title>`: `Inspirado en {nombre} · Elegassence`. Descripción: `{nombre}: fragancia {género} de la colección {colección}, preparada por pedido en Bogotá. Tamaños de 30, 50 y 100 ml.`
- Canonical, Open Graph y Twitter Card (imagen principal cuando exista).
- JSON-LD `Product`: `name`, `brand: Elegassence`, `description`, `offers` (`priceCurrency: COP`, `lowPrice`/`highPrice` con los precios con descuento de 30 y 100 ml, `availability` según `disponible`) y `BreadcrumbList`.
- `alt` de imágenes: `Frasco de {nombre}, foto {n}`. Sin palabras prohibidas.

## Criterios de aceptación
- `/perfume/versace-eros/` muestra "Fragancia masculina", precio $25.000 tachado $35.000, notas de salida "Menta, manzana verde y limón.", corazón "Tonka y geranio." y fondo "Vainilla, cedro y vetiver.".
- Elegir 100 ml muestra $60.000 tachado $84.000 y 2 envases; elegir 30 ml muestra la nota de envase único.
- En `/perfume/jpg-le-beau/` aparece una sola tarjeta "Notas".
- Agregar 2 unidades de 50 ml con envase 2 crea una línea `versace-eros + 50 + e50-2` con cantidad 2.
- La página pasa Lighthouse SEO ≥ 95 y `Product` valida en la herramienta de resultados enriquecidos.

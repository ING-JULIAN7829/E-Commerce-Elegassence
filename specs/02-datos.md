# 02 · Datos y generación de páginas

Los JSON de `data/` ya están generados y validados (43 perfumes, 7 combos). Cópialos a `src/data/`.

## `perfumes.json` (array de 43)
```json
{
  "id": "versace-eros",
  "nombre": "Versace Eros",
  "casa": "Versace",
  "genero": "masculina",            // masculina | femenina | unisex
  "coleccion": "Fresca",            // Dulce | Ámbar | Fresca | Nicho (sugerida)
  "aromas": ["fresco", "dulce", "amaderado"],   // filtro web; derivados de notasTags
  "notasTags": ["Fresco / Marino", "Vainilla", "..."],
  "notas": { "salida": "...", "corazon": "...", "fondo": "..." },   // o null
  "notasUnica": null,               // texto cuando no hay separación (2 perfumes)
  "ocasiones": ["Fiesta / club", "Salir de noche", "Casual"],      // no se muestran en v1
  "descripcion": null,              // texto largo opcional; null = plantilla
  "disponible": true,
  "orden": 7,
  "imagenes": []                    // rutas reales cuando existan
}
```
- `genero` → etiqueta "Fragancia masculina / femenina / unisex" y categoría del filtro (`masculinas`, `femeninas`, `unisex`).
- Los 2 perfumes sin separación de notas (`jpg-le-beau`, `valentino-uomo-born-in-roma-intense`) usan `notasUnica`: la página de detalle muestra una sola tarjeta "Notas" en vez de salida/corazón/fondo.
- `aromas` se derivó con este mapeo, **validado por Julián** (editable en el JSON):
  - dulce: Vainilla, Gourmand, Frutal, Coco / Tropical
  - floral: Floral, Rosa
  - amaderado: Amaderado, Oud, Tabaco / Cuero, Ámbar
  - fresco: Cítrico, Fresco / Marino, Limpio / Jabonoso, Lavanda
  - especiado: Especiado
- **Descripción en la web** (cuando `descripcion` es `null`):
  `Una fragancia {masculina|femenina|unisex} de la colección {coleccion}. Notas: {notas en una línea}. Inspirada en {nombre}.`
  No se reutilizan textos de marketing de terceros (el diseño trae uno para Versace Eros: no usarlo).
- Imágenes por convención: `/img/perfumes/{id}-1.webp` … `-4.webp` (principal + 3). Si no existen, se pinta el marcador.

## `combos.json` (array de 7)
```json
{ "id": "trio-esencia", "nombre": "Trío Esencia", "nombreCampana": "Aguinaldo",
  "espacios": [30, 30, 30], "precio": 65000, "orden": 1 }
```
`nombreCampana` es interno: **no se muestra**. `posicionImagen` (opcional, p. ej. `"50% 12%"`) es el `object-position` con que se recorta la foto del combo dentro del recuadro 4:3 de la tarjeta; sin ese campo se usa `50% 74%` (pensado para fotos verticales 3:4; las cuadradas necesitan su propio valor). "Por separado" y "ahorro" se calculan, no se guardan.

## `envases.json`
Mapa por tamaño (`"30"`, `"50"`, `"100"`) con `{ id, nombre, sobrecosto, incluido, imagen, provisional }`. Nombres y fotos definidos (30 ml: Cristal · 50 ml: Ébano, Esfera · 100 ml: Azabache, Bruma). `ancho` y `alto` son los píxeles de la imagen (para evitar saltos de diseño). El envase `incluido` no suma; los otros llevan `sobrecosto`. `provisional: true` solo queda en los envases cuyo sobrecosto Julián aún no define; al definirlo pasa a `false`.

## `config.json`
Marca, URL del sitio, WhatsApp (pedidos y reclamos), redes, `webhookUrl` (vacío = modo simulación), precios por tamaño, zonas y mínimos, tiempos, mensajes del banner, banderas (`resenas`, `blog`, `mostrarEtiquetasPlaceholder`, `pixelPurchaseCliente`), recomendados del inicio y combos del inicio. Todo el código lee de aquí; no se duplican números.

## Validación (`scripts/validate-data.mjs`, corre en `npm run validate` y antes del build)
Falla con error si:
1. `perfumes.json` está vacío, o los `id` se repiten, o un `genero` no es masculina/femenina/unisex. La cantidad de perfumes no es fija (ver `AGREGAR-PERFUME.md`).
2. Un perfume no tiene `aromas`, o `aromas` contiene valores fuera de floral, amaderado, fresco, dulce, especiado.
3. Un combo tiene espacios fuera de 30/50/100, o `precio` ≥ suma por separado a precio sin descuento, o `precio` ≥ la suma de los mismos tamaños a precio con descuento (el combo debe ser más barato que comprar así).
4. `recomendados` o `combosInicio` referencian ids que no existen.
5. Algún texto contiene palabras prohibidas.
6. Un perfume está `disponible: false` sin que el listado de pendientes lo mencione (solo advertencia).

Advertencias (no bloquean el build, pero salen en consola y en `PENDIENTES.md`): `provisional: true` en precios o envases (hoy solo los envases); perfumes sin imágenes; `webhookUrl` vacío.

## Generación del sitio (`scripts/build.mjs`)
1. Valida datos.
2. Lee `src/pages/*.html`, inserta parciales (`header`, `banner`, `footer`) y escribe en `dist/` con URLs limpias (`dist/catalogo/index.html`).
3. Genera `dist/perfume/{id}/index.html` para cada perfume desde `templates/perfume.html` con: `<title>`, descripción, canonical, Open Graph, JSON-LD (Product + BreadcrumbList) y el contenido ya pintado (notas, descripción, relacionados) para que funcione sin JS salvo el carrito.
4. Copia `src/css`, `src/js`, `src/data`, `src/img`, `src/fonts`, `src/videos`.
5. Genera `sitemap.xml` (todas las páginas excepto checkout y 404) y `robots.txt`.
6. Busca palabras prohibidas en todo el HTML generado.

# 11 · Calidad: rendimiento, SEO, accesibilidad, responsive y pruebas

## QA-01 Lighthouse (modo móvil, conexión simulada "Slow 4G", sobre el despliegue de la rama)
Páginas medidas: Inicio, Catálogo, Detalle (`/perfume/versace-eros/`), Combos, Finalizar pedido.
| Categoría | Objetivo |
|---|---|
| Rendimiento | ≥ 90 |
| Accesibilidad | ≥ 95 |
| Buenas prácticas | ≥ 95 |
| SEO | ≥ 95 |
Métricas: LCP < 2,5 s · CLS < 0,1 · TBT < 200 ms · INP < 200 ms.
Si una página de Inicio no llega a 90 por el video del hero, se acepta ≥ 85 con el video diferido, pero hay que dejarlo anotado en `PENDIENTES.md`.

## QA-02 Presupuesto de rendimiento (por página, transferido y comprimido)
- JS propio: ≤ 60 KB (sin el script del Pixel).
- CSS: ≤ 40 KB.
- Fuentes: ≤ 120 KB en total (`woff2`, subconjunto latino, máximo 3 familias; usar variables si existen). Precargar solo la fuente del texto principal y el logotipo.
- Imágenes: **siempre en 3 formatos con el mismo nombre — AVIF (la más liviana), WebP y JPG (respaldo)** — servidas con `<picture>` (`core/imagen.js`: el navegador usa la primera que entienda). Se generan con `python scripts/generar-imagenes.py` y `npm run build` falla si a alguna imagen de `src/img` le falta un formato (un `<source>` con archivo faltante no cae al siguiente formato). En los datos se escribe una sola ruta (la `.webp`) y las otras dos se derivan. Tamaños responsivos con `srcset`/`sizes` donde la imagen es grande (hero: 640/1280/1920), `width` y `height` siempre. `loading="lazy"` salvo la imagen del LCP (`fetchpriority="high"`). Ninguna imagen de tarjeta > 80 KB en WebP (hoy ~45 KB; el AVIF ~30 KB y el JPG ~90 KB).
- Video del hero: ≤ 3 MB, H.264, sin audio, con póster. No se descarga con `saveData`.
- Sin librerías de terceros (jQuery, carruseles, etc.). Sin fuentes desde CDN externo.
- JS cargado con `type="module"` (diferido por naturaleza). Nada bloqueante en `<head>` salvo el Pixel, que se carga con el patrón asíncrono oficial.
- CSS crítico mínimo en línea solo si hace falta para el LCP; el resto en archivo con caché larga.
- Caché en `netlify.toml`: `/css/*`, `/js/*`, `/fonts/*`, `/img/*` con `Cache-Control: public, max-age=31536000, immutable` y nombres con hash **o** `max-age` corto si no hay hash (decidir en la fase 0 y dejarlo documentado).

## QA-03 SEO básico
- `<html lang="es-CO">`, `<title>` y `<meta name="description">` únicos por página.
- `<link rel="canonical">`, Open Graph y Twitter Card (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`, `og:locale = es_CO`).
- Una sola `<h1>` por página y jerarquía de títulos sin saltos.
- `sitemap.xml` y `robots.txt` generados por el build (sitemap sin checkout ni 404; `robots.txt` apunta al sitemap).
- Datos estructurados: `Organization` (Inicio), `Product` y `BreadcrumbList` (Detalle).
- URLs limpias con barra final. Página 404 propia con enlaces a Inicio y Catálogo.
- `alt` descriptivo en imágenes (decorativas con `alt=""`). Enlaces con texto claro.
- El dominio (`siteUrl`) sale de `config.json`; al comprar `elegassence.com` solo se cambia ahí.

## QA-04 Accesibilidad (WCAG 2.1 AA)
- Contraste de texto ≥ 4,5:1 (texto grande ≥ 3:1). Revisar `--subtle` (#737373) sobre blanco y el texto gris del pie.
- Navegación completa con teclado y orden de tabulación lógico. Enlace "Saltar al contenido" al inicio.
- `:focus-visible` claro en todos los controles; en fondos oscuros el contorno es blanco.
- Carrusel, pestañas, menú móvil y carrito: roles y atributos ARIA según `03`, `04`.
- Formularios: `<label>` asociado, errores con `aria-describedby`, `aria-invalid`, y `role="alert"` para el mensaje general.
- Objetivos táctiles ≥ 44 × 44 px.
- `prefers-reduced-motion` respetado en banner, carrusel y desplazamientos.
- Precios tachados con texto accesible ("Precio regular $35.000").
- Revisar con Lighthouse y axe (manual) y con VoiceOver o TalkBack en Detalle y Checkout.

## QA-05 Responsive
- Un punto de quiebre de diseño en **820 px**, con ajustes fluidos entre 820 y 1100 px (menos columnas).
- Anchos a verificar: 320, 360, 390, 768, 820, 1024, 1280, 1440.
- Sin scroll horizontal en ningún ancho. Texto sin recortes. Imágenes con proporción fija.
- Zonas táctiles y menús según `03`.
- Los diseños móviles de `design/movil/` mandan sobre lo que se deduzca del desktop; lo no diseñado está definido en cada spec (menú, filtros, barra de compra).

## QA-06 Pruebas automáticas (`node --test`, sin dependencias)
- `pricing.test.mjs`: los 9 ejemplos de RN-04, aviso de faltante, ahorro, combos, sobrecostos de envase, redondeos.
- `cart.test.mjs`: identidad de líneas, fusión, límites 1–10, descarte de perfumes inexistentes o agotados, persistencia con `localStorage` simulado.
- `checkout.test.mjs`: validaciones y normalización de celular, `construirPedido`, `construirMensajeWhatsApp`, `pedidoId` (formato y alfabeto).
- `data.test.mjs`: invariantes de `02-datos.md` y palabras prohibidas.

## QA-07 Lista de verificación manual antes de publicar
- [ ] Flujo completo en iPhone Safari y Android Chrome: agregar, carrito, cambiar destino, checkout, WhatsApp.
- [ ] Pedido real de prueba llega a Google Sheets con todas las columnas.
- [ ] Evento Purchase de prueba visible en "Test Events" de Meta.
- [ ] Lighthouse móvil de las 5 páginas dentro del objetivo.
- [ ] Sin textos `[Foto…]` visibles en producción (`mostrarEtiquetasPlaceholder = false`).
- [ ] Búsqueda de palabras prohibidas en `dist/`: 0 resultados.
- [ ] Enlaces del pie y de las páginas legales verificados.

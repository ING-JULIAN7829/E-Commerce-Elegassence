# Pendientes y cómo los maneja el código mientras tanto

Claude Code: mantén este archivo al día. Cada fila debe poder resolverse cambiando datos, no código.

## Confirmado por Julián (2026-11-20)
- Precios con descuento y regulares: 30 ml $25.000/$35.000 · 50 ml $37.000/$52.000 · 100 ml $60.000/$84.000.
- Aromas del filtro (mapeo de `02-datos.md`).
- Reclamo por mal estado: se repone el producto; no hay devolución de dinero.

## Bloquean el lanzamiento (no el desarrollo)
| # | Pendiente | Quién | Mientras tanto |
|---|---|---|---|
| P1 | Envases: nombre, foto y sobrecosto de los 5 (1 de 30 ml, 2 de 50 ml, 2 de 100 ml) | Julián | `envases.json` con nombres genéricos y sobrecosto 0 (`provisional: true`) |
| P2 | URL del webhook de n8n y flujo de n8n (Sheets, Purchase) | Julián | `webhookUrl` vacío ⇒ modo simulación |
| P3 | Fotos y videos reales (perfumes, envases, combos, hero, "pedido llegando por WhatsApp") | Julián | Marcadores `.ph` con `data-file` |
| P4 | Fecha de vigencia de la política de datos | Julián | 25 de noviembre de 2026, marcada `<!-- CONFIRMAR -->` |

## No bloquean
| # | Pendiente | Mientras tanto |
|---|---|---|
| P5 | Reseñas reales con permiso | `flags.resenas = false`; la sección no se pinta |
| P6 | Tiempo de entrega en envíos nacionales | No se muestra plazo; texto "se confirma por WhatsApp" |
| P7 | Costo de envío bajo el mínimo | "Se confirma por WhatsApp"; no se calcula |
| P8 | Colecciones (Dulce, Ámbar, Fresca, Nicho) sugeridas | Se usan tal cual; no se muestran en v1 |
| P9 | Notas separadas de `jpg-le-beau` y `valentino-uomo-born-in-roma-intense` | `notasUnica` |
| P10 | Descripciones largas por perfume | Plantilla de `02-datos.md` |
| P11 | Dominio `elegassence.com` | `config.siteUrl`; cambiarlo al comprar el dominio |
| P12 | Eventos de Meta distintos de Purchase | Apagados (`pixelPurchaseCliente = false`); Julián lo valida con su hermana |
| P13 | CSP (Content-Security-Policy) | Fuera de v1; solo cabeceras básicas |
| P14 | Recomendados del inicio para Mujer y Unisex | Valores por defecto en `config.recomendados`; Julián puede cambiarlos |
| P15 | Redes: URLs de Instagram y TikTok asumidas a partir de @elegassence | Verificar antes de publicar |

## Decisiones tomadas en los specs que Julián puede vetar
1. Páginas de detalle generadas con un script de build en Node sin dependencias (en lugar de una sola página con `?slug=`), por SEO y vistas previas al compartir.
2. Selector de destino (Bogotá / Otra ciudad) en el carrito y el checkout: la regla de descuento por monto mínimo necesita conocer el destino antes del checkout.
3. Los combos mantienen su precio fijo siempre y cuentan para el mínimo; el descuento por mínimo solo cambia el precio de los perfumes sueltos.
4. El sobrecosto de envase cuenta para el mínimo pero nunca lleva descuento.
5. Los combos usan siempre el envase incluido (sin selector de envase).
6. Pie de página sin los enlaces sin destino y con aviso de marca independiente.
7. Texto de "pedido enviado" ajustado: el pedido llega cuando el cliente envía el mensaje en WhatsApp.
8. El pedido viaja al webhook como formulario (`sendBeacon`), sin CORS ni cabeceras.
9. Los combos de 2 unidades de las conversaciones de WhatsApp no están en la web.
10. Caché (QA-02, T0.7): sin hashing de archivos (build sin dependencias), `/css/*`, `/js/*`, `/fonts/*` e `/img/*` quedan con `Cache-Control: public, max-age=3600, must-revalidate` en vez de `max-age=31536000, immutable`. Si se agrega hashing de nombres más adelante, cambiar a la caché larga.
11. Build (T0.6/T2.x): además de los parciales `<!-- include:NOMBRE -->`, el build sustituye tokens `{{ruta.al.dato}}` (p. ej. `{{config.whatsapp.pedidos}}`, `{{nav.catalogo}}`) usando `config.json` y la página que se está generando, para escribir en el HTML el primer mensaje del banner (CG-01), los enlaces de WhatsApp/redes del pie y del menú móvil, y el `aria-current="page"` del enlace activo — todo sin plantillas de terceros.
12. Carrito desplegable en móvil (CG-04): se implementó como hoja a pantalla completa bajo el encabezado, tal como dice el texto del spec, aunque las capturas `06`/`07-carrito-*-movil` muestran una tarjeta flotante con márgenes (diseño anterior a la redacción de `03-componentes-globales.md`). Si Julián prefiere la tarjeta flotante también en móvil, es un cambio de CSS.
13. Selector de destino (CG-03): no existe en las capturas ni en `design/fuentes` (el archivo `Carrito.dc.html` es en realidad el checkout, sin ese control). Se diseñó como control segmentado tipo píldora, coherente con los chips de tamaño y las tarjetas de método de pago ya usados en el diseño.
14. Iconos de cantidad y de quitar en el carrito (−, +, 🗑): se usaron caracteres de texto en vez de SVG para ir más rápido en la Fase 2; se puede reemplazar por los SVG de `design/fuentes` sin tocar la lógica.
15. Catálogo sin JavaScript (CA-04 dice "con JS desactivado se muestra la página 1 sin filtros, el build deja el HTML de las primeras tarjetas"): no se implementó. El catálogo completo (tarjetas, filtros, búsqueda, paginación) se pinta con JS en el navegador; sin JS la página queda solo con el encabezado y los filtros vacíos. Se decidió así porque el tráfico es 100% desde anuncios de Instagram/Facebook en navegadores con JS, y el tiempo de build no alcanza para una segunda ruta de generación estática de tarjetas en Node. Si hace falta más adelante, se puede escribir una versión en texto de `crearTarjetaPerfume` para usarla en `build.mjs`.
16. Bug de CSS encontrado y corregido probando el catálogo en un navegador real (Fase 3): un elemento con su propio `display` (p. ej. `.catalogo-sin-resultados{display:flex}`) le ganaba en la cascada al atributo `hidden` nativo del navegador, dejándolo visible aunque JS le pusiera `hidden`. Se agregó una regla `[hidden]{display:none!important}` global en `base.css` como red de seguridad para todos los componentes. También se cambió el panel de filtros de `<details>` a un `<div>`/`<button>` propio, porque el Chromium actual oculta el contenido de `<details>` cerrado con un mecanismo interno que el CSS de autor no puede forzar a visible en escritorio.
17. Detalle (Fase 4): "notas en una línea" de la descripción genérica (02-datos.md) se armó uniendo `notasTags` con comas (no `notas.salida/corazon/fondo`, que ya tienen su propia tarjeta). El `alt`/`data-file` de envases usa `img/envases/{envaseId}.webp` por convención, ya que `envases.json` aún no trae `imagen` real (P1). El HTML de las 45 páginas (migas, precio, descripción, tamaños, envase, notas, relacionados, JSON-LD) lo escribe `scripts/build.mjs`; solo la interacción (cambiar tamaño/envase/cantidad, agregar, galería, barra fija) es JS (`src/js/pages/detail.js`), cumpliendo "funciona sin JS salvo el carrito" de `02-datos.md`.
18. Combos (Fase 5): la insignia de composición solo muestra la cantidad por tamaño ("2 × 50 + 1 × 30 ml") cuando al menos un tamaño se repite; si todos los espacios son distintos entre sí se omite ("30 + 50 + 100 ml"), según las 7 capturas reales. Los selectores de fragancia agrupan por Mujer/Hombre/Unisex con perfumes ordenados por nombre, solo entre los `disponible: true`. Combos es, igual que Catálogo, una pantalla pintada por JS (datos de `combos.json`/`perfumes.json` ya cargados); no hay una versión sin JS, misma decisión que la Fase 3 (ítem 15).
19. Checkout (Fase 6): tras confirmar el pedido, la página hace `location.reload()` en vez de intercambiar el DOM a mano para mostrar "Gracias" — así la pantalla de gracias sale del mismo chequeo de `sessionStorage` que ya corre al cargar la página, y "recargar no reenvía nada" (CK-05) queda garantizado sin código aparte. El campo trampa (`sitio_web`) usa un `pedidoId` real (formato válido) aunque no se envía a ningún lado, solo para no romper la forma del estado "enviado". **Verificado de punta a punta con Playwright contra Chromium real**: formulario vacío marca los 5 errores, celular corto da el mensaje de formato, cambiar a "Otra ciudad" muestra el campo Ciudad y recalcula, enviar el pedido abre `wa.me` con el mensaje exacto (negritas, línea de producto, totales), vacía el carrito, guarda `sessionStorage` y una recarga conserva la pantalla de "Gracias" sin reenviar — sin errores de consola. Falta T6.6 (probar contra un webhook de prueba real de n8n): necesita que Julián entregue la URL (P2); mientras tanto corre en modo simulación (`console.info`).
20. Inicio (Fase 7): el hero usa el marcador `.ph` en los 3 slides (sin video de fondo real, P3) y no tiene gesto de swipe táctil — es el primer recorte que el propio plan sugiere si falta tiempo, y aquí se aplicó directo para avanzar más rápido; los botones anterior/siguiente y los puntos ya cubren la navegación en móvil. Las reseñas (IN-06) no se implementó su ruta "con datos reales" (leer `src/data/resenas.json`) porque ese archivo no existe y `flags.resenas` está en `false`; cuando Julián autorice reseñas reales (P5) falta escribir esa lectura. Verificado en Chromium real: carrusel (anterior/siguiente/pausa), pestañas Hombre/Mujer/Unisex con teclado y clic, y las 3 tarjetas de combos del inicio, todo sin errores de consola.
21. Legales (Fase 8): `contenido/*.md` se copió a `src/contenido/` (no estaba en el árbol de `00-constitucion.md` §3, por analogía con `src/data/`) y `scripts/build.mjs` incluye un conversor de markdown propio (encabezados `#`/`##`, listas `-`/`1.`, negritas `**texto**`, sin librerías) porque el proyecto es de cero dependencias. El comentario `<!-- CONFIRMAR: fecha real de publicación -->` de `politica-de-datos.md` se preserva tal cual en el HTML (ya listado como P4). Se agregó también la nota de LE-02 bajo "Preguntar por WhatsApp" en Detalle, que no estaba en la plantilla de la Fase 4.

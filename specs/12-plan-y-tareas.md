# 12 · Plan y tareas

Meta: en línea el **25 de noviembre de 2026**. Calendario de referencia: construir del 21 al 23, probar el 24, publicar el 25.
Marca cada tarea con `[x]` al terminarla. Cada fase termina con `npm test` y `npm run build` en verde y un commit.

## Fase 0 · Base (rama `rediseno-v2`)
- [x] T0.1 Crear la rama `rediseno-v2` desde la principal. La versión actual queda intacta.
- [x] T0.2 Estructura de carpetas (`00-constitucion.md` §3), `package.json` (`type: module`; scripts `build`, `dev`, `validate`, `test`), `netlify.toml`.
- [x] T0.3 Copiar `specs/data/*.json` a `src/data/` y `design/` a la raíz.
- [x] T0.4 `scripts/validate-data.mjs` (reglas de `02-datos.md`) y `data.test.mjs`.
- [x] T0.5 `tokens.css`, `base.css`, fuentes autoalojadas, componente `.ph` (marcadores).
- [x] T0.6 `scripts/build.mjs` mínimo: copia estáticos, inserta parciales, URLs limpias. Servidor local para `dev`.
- [x] T0.7 Documentar la estrategia de caché elegida (QA-02).

## Fase 1 · Núcleo sin interfaz (con pruebas)
- [x] T1.1 `core/config.js`, `core/format.js` (pesos, porcentaje con coma).
- [x] T1.2 `core/zone.js` (valor, persistencia, evento).
- [x] T1.3 `core/pricing.js` (RN-04) + `pricing.test.mjs` con los 9 ejemplos.
- [x] T1.4 `core/cart.js` (RN-09) + `cart.test.mjs`.
- [x] T1.5 `core/catalog.js` (filtro, búsqueda sin tildes, paginación, URL) + pruebas.

## Fase 2 · Componentes globales
- [x] T2.1 Banner rotativo (CG-01).
- [x] T2.2 Encabezado desktop y móvil con menú móvil (CG-02).
- [x] T2.3 Selector de destino (CG-03).
- [x] T2.4 Carrito desplegable (CG-04) y toast (CG-05).
- [x] T2.5 Pie (CG-06) y aviso CG-08.
- [x] T2.6 Tarjeta de perfume (CG-07).

## Fase 3 · Catálogo
- [x] T3.1 Página, filtros, búsqueda, paginación y URL (CA-01 a CA-04).
- [x] T3.2 Estado sin resultados y versión móvil (CA-06, CA-07).

## Fase 4 · Detalle (45 páginas generadas)
- [x] T4.1 `templates/perfume.html` y generación en el build (DE-05, JSON-LD).
- [x] T4.2 Interacción de tamaño, envase, cantidad y agregar (DE-01, DE-03).
- [x] T4.3 Relacionados (DE-02) y barra móvil (DE-04).

## Fase 5 · Combos
- [x] T5.1 Tarjetas, filtros y panel (CB-01 a CB-03).
- [x] T5.2 Validación y agregado al carrito (CB-04, CB-05) y móvil (CB-06).

## Fase 6 · Checkout e integraciones
- [x] T6.1 `integrations/order.js` (`construirPedido`, `pedidoId`, celular) + pruebas.
- [x] T6.2 `integrations/whatsapp.js` (`construirMensajeWhatsApp`) + pruebas de texto exacto.
- [x] T6.3 `integrations/tracking.js` (`fbp`, `fbc`, UTM en `sessionStorage`).
- [x] T6.4 Formulario, validación y resumen (CK-01 a CK-04).
- [x] T6.5 Flujo de envío, modo simulación y pantalla de gracias (CK-05, CK-06).
- [ ] T6.6 Probar contra un webhook de prueba de n8n (solo en la rama). **Pendiente de Julián**: necesita la URL del webhook de prueba (ver `specs/PENDIENTES.md` P2).

## Fase 7 · Inicio
- [x] T7.1 Hero con carrusel (IN-01). Sin swipe táctil ni video de fondo (recorte #1 de esta fase; ver `PENDIENTES.md`).
- [x] T7.2 Recomendados, combos, franja y "Comprar es así de fácil" (IN-02 a IN-05).
- [x] T7.3 Reseñas condicionadas por bandera (IN-06): hoy `flags.resenas = false`, la sección no existe en el HTML (ver P5 en `PENDIENTES.md`).

## Fase 8 · Legales
- [x] T8.1 Convertir `contenido/*.md` a páginas (LE-01, LE-02) y enlaces.

## Fase 9 · Calidad
- [x] T9.1 SEO: metadatos, sitemap, robots, JSON-LD, 404 (QA-03).
- [x] T9.2 Accesibilidad (QA-04) con revisión de contraste y teclado.
- [x] T9.3 Responsive en todos los anchos (QA-05).
- [x] T9.4 Lighthouse en las 5 páginas y ajustes hasta cumplir QA-01. Checkout queda documentado aparte (ver `PENDIENTES.md`).
- [x] T9.5 Revisión de palabras prohibidas y de marcadores visibles.

## Fase 10 · Salida
- [ ] T10.1 Resolver `PENDIENTES.md`: envases, webhook real, fotos y videos.
- [ ] T10.2 `mostrarEtiquetasPlaceholder = false` en producción.
- [ ] T10.3 Lista QA-07 completa.
- [ ] T10.4 Decisión de Julián: fusionar `rediseno-v2` a la rama principal o promoverla como rama de producción en Netlify.

## Dependencias
Fase 0 → 1 → 2 → (3, 4, 5 en paralelo) → 6 → 7 → 8 → 9 → 10. La fase 8 puede adelantarse en cualquier momento después de la 0.

## Si falta tiempo (recorte, en este orden)
1. Swipe táctil del hero y video de fondo (queda póster estático).
2. Relacionados dinámicos (queda lista fija).
3. Barra fija de compra móvil en Detalle.
Lo que **no** se recorta: precios y descuento (RN-04), carrito, combos, checkout, mensaje de WhatsApp, páginas legales, rendimiento móvil.

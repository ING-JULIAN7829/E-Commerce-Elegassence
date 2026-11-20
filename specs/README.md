# Specs — Rediseño tienda web Elegassence (v2)

Para quien implementa (Claude Code): este paquete es la fuente de verdad. Si algo no está aquí ni en las capturas de `design/`, **no lo inventes**: déjalo como marcador, regístralo en `PENDIENTES.md` y sigue.

- **Rama:** `rediseno-v2`, independiente de la versión actual. La rama principal no se toca hasta el lanzamiento.
- **Meta:** en línea el **25 de noviembre de 2026**.
- **Stack:** HTML + CSS + JS (módulos ES nativos), sin frameworks ni dependencias en el navegador. Un script de build en Node, sin dependencias, genera las 45 páginas de detalle.
- **Diseño aprobado:** capturas en `design/desktop` (1440 px) y `design/movil` (390 px), `design/diseno-vistas.pdf` y referencia de estilos en `design/fuentes/*.dc.html`. Ante duda de apariencia manda la captura.
- **Idioma:** español de Colombia, tuteo.

## Orden de lectura
| Archivo | Contenido |
|---|---|
| `00-constitucion.md` | Principios, stack, estructura de carpetas, tokens de diseño, reglas de texto |
| `01-reglas-de-negocio.md` | Precios, descuento por monto mínimo, envío, combos, envases, pagos |
| `02-datos.md` | Esquemas JSON, validación, cómo se generan las páginas de detalle |
| `03-componentes-globales.md` | Encabezado, banner rotativo, menú móvil, carrito, selector de destino, pie |
| `04-inicio.md` | Pantalla Inicio |
| `05-catalogo.md` | Pantalla Catálogo |
| `06-detalle.md` | Pantalla Detalle de perfume |
| `07-combos.md` | Pantalla Combos |
| `08-checkout.md` | Pantalla Finalizar pedido |
| `09-legales.md` | Páginas de datos y de cambios y entregas |
| `10-integraciones.md` | Webhook de n8n, mensaje de WhatsApp, Pixel, Google Sheets |
| `11-calidad.md` | Lighthouse, SEO, accesibilidad, responsive, pruebas |
| `12-plan-y-tareas.md` | Fases, tareas, dependencias y lista de salida |
| `contenido/` | Textos finales de las páginas legales |
| `data/` | `perfumes.json` (45), `combos.json` (7), `envases.json`, `config.json` |
| `PENDIENTES.md` | Qué falta y cómo lo maneja el código mientras tanto |

## Reglas de oro
1. **Todo precio se calcula en un solo módulo** (`src/js/core/pricing.js`). Ninguna pantalla suma ni resta precios por su cuenta.
2. **Los datos viven en `src/data/*.json`.** Nada de precios, nombres ni textos de perfumes en el HTML o el JS.
3. **Nunca confíes en precios guardados**: el carrito guarda ids y cantidades; los precios se recalculan siempre.
4. **Palabras prohibidas** en cualquier texto visible, atributo `alt` o metadato: réplica, imitación, copia, genérico, falso, clon. El build debe fallar si las encuentra.
5. **Cada requisito tiene un criterio verificable.** No des por terminada una tarea sin cumplirlo.

## Arranque sugerido (prompt para Claude Code)
> Lee `specs/README.md` y `specs/00-constitucion.md`. Trabaja en la rama `rediseno-v2`. Sigue `specs/12-plan-y-tareas.md` fase por fase. Al terminar cada fase, corre las pruebas, marca la fase en `specs/12-plan-y-tareas.md` y resume qué quedó en `PENDIENTES.md`. Si una regla no está en los specs, pregunta; no la inventes.

## Definición de terminado (global)
- `npm run validate` y `npm test` pasan.
- `npm run build` genera `dist/` sin errores ni advertencias bloqueantes.
- Lighthouse móvil cumple los objetivos de `11-calidad.md` en las 5 páginas clave.
- Flujo completo probado: agregar → carrito → checkout → WhatsApp abierto con el mensaje correcto → fila en Google Sheets.
- Sin textos con palabras prohibidas ni marcadores `TODO` visibles.

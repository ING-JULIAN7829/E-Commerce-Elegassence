# 00 · Constitución del proyecto

## 1. Principios
1. **Simple primero.** HTML semántico, CSS propio, JS modular y pequeño. Cada dependencia necesita una razón escrita.
2. **Rápido en celular.** El tráfico llega de pauta en Instagram y Facebook, casi todo desde móvil. Se diseña y se mide primero en móvil.
3. **El pedido nunca se pierde.** Aunque falle el webhook, el cliente llega a WhatsApp con su pedido completo en el mensaje.
4. **Una sola fuente de verdad** para precios, perfumes y textos: `src/data/`.
5. **Honestidad comercial.** No se muestran precios, ahorros, reseñas ni stock que no sean reales.

## 2. Stack y restricciones
- HTML5 + CSS (variables, grid, flex) + JS ES2022 con `<script type="module">`. Sin frameworks, bundlers ni librerías en el navegador.
- Node ≥ 20 solo para: `scripts/build.mjs` (genera páginas, sitemap y copia estáticos), `scripts/validate-data.mjs` y las pruebas con `node:test`. **Cero dependencias npm.**
- Hosting: Netlify. `netlify.toml` con `command = "npm run build"` y `publish = "dist"`. La rama `rediseno-v2` usa Branch Deploy y no afecta producción.
- Estado del cliente en `localStorage` (con `try/catch`; si falla, el sitio funciona con carrito en memoria).
- Sin base de datos ni API propia. El único backend es el webhook de n8n (ver `10-integraciones.md`).
- Navegadores: últimas 2 versiones de Chrome, Safari, Firefox y Edge; iOS Safari 15+; Chrome Android.
- Script de Meta Pixel: **reutiliza el snippet que ya está instalado en la rama principal** (no cambies el ID). Solo se mantiene el evento base PageView.

## 3. Estructura de carpetas
```
/
├─ netlify.toml
├─ package.json                 (type: module; scripts: build, dev, validate, test)
├─ specs/                       (este paquete)
├─ design/                      (capturas y fuentes del diseño)
├─ scripts/
│  ├─ build.mjs
│  └─ validate-data.mjs
├─ src/
│  ├─ data/                     perfumes.json combos.json envases.json config.json
│  ├─ pages/                    index.html catalogo.html combos.html finalizar-pedido.html
│  │                            politica-de-datos.html cambios-y-entregas.html 404.html
│  ├─ templates/                perfume.html  header.html  footer.html  banner.html
│  ├─ css/                      tokens.css base.css components.css + una hoja por pantalla
│  ├─ js/
│  │  ├─ core/                  config.js  format.js  zone.js  cart.js  pricing.js  catalog.js
│  │  ├─ ui/                    header.js  banner.js  cart-dropdown.js  toast.js  product-card.js
│  │  ├─ pages/                 home.js  catalog.js  detail.js  combos.js  checkout.js
│  │  └─ integrations/          order.js  whatsapp.js  tracking.js
│  ├─ img/  fonts/  videos/
├─ tests/                       pricing.test.mjs  cart.test.mjs  checkout.test.mjs  data.test.mjs
└─ dist/                        (generado, ignorado por git)
```
Los parciales (`header`, `footer`, `banner`) los inserta el build en cada página; no se cargan por JS.

## 4. Convenciones
- Nombres de archivos y URLs en minúscula y con guiones. URLs limpias: `/catalogo/`, `/combos/`, `/finalizar-pedido/`, `/perfume/versace-eros/`.
- JS: módulos pequeños, funciones puras en `core/` (sin DOM) con pruebas. El DOM solo se toca en `ui/` y `pages/`.
- Dinero: enteros en pesos colombianos. Formato `$25.000` con `Intl.NumberFormat('es-CO')`, sin decimales. Porcentajes con coma decimal (`13,3%`).
- Eventos propios en `document`: `eg:cart-changed`, `eg:zone-changed`.
- CSS: mobile first, un solo punto de quiebre en **820 px** (el del diseño). Entre 820 y 1100 px las cuadrículas bajan columnas (ver cada pantalla).
- Cada interacción tiene `:focus-visible` visible y objetivo táctil ≥ 44 px.
- Commits pequeños, mensajes en español, uno por tarea del plan.

## 5. Tokens de diseño (de `design/fuentes`)
| Token | Valor |
|---|---|
| `--ink` | `#1C1C1E` (texto, botones primarios, pie) |
| `--white` | `#FFFFFF` |
| `--muted` | `#5C5C5F` |
| `--subtle` | `#737373` (palabras en peso 300 de los títulos) |
| `--surface` | `#F6F6F6` (tarjetas y paneles) |
| `--placeholder` | `#EDEDED` |
| `--line` | `#DADADA` / `#D0D0D2` |
| `--dark-2` | `#3A3A3D` |
| `--accent` | `#A67C52` |
| `--badge` | `#D17B39` (contador del carrito) |
| `--error` | rojo del diseño (toma el valor de la captura `10-checkout-con-errores`; si no es exacto, usa `#B42318`) |

- **Tipografías:** *Playfair Display* (logotipo "Elegassence"), *DM Sans* (texto), *Urbanist* (titulares y botones, según `design/fuentes`). Autoalojadas en `woff2`, subconjunto latino, `font-display: swap`. Presupuesto en `11-calidad.md`.
- Títulos de página con dos pesos: primera palabra en peso 300 color `--subtle`, resto en peso 500 color `--ink` (ver "Nuestro **catálogo**").
- Tarjetas con esquinas muy redondeadas, chips y botones tipo píldora (`border-radius: 999px`).
- Marcadores de imagen: caja `--placeholder` con silueta de frasco. El texto visible `[Foto: …]` solo se muestra si `config.flags.mostrarEtiquetasPlaceholder` es `true` (activo en la rama de pruebas, apagado en producción). El nombre real de archivo va siempre en `data-file`.

## 6. Reglas de texto
- Tuteo, frases cortas, sin lenguaje de folleto corporativo.
- **Palabras prohibidas:** réplica, imitación, copia, genérico, falso, clon (en cualquier mayúscula o acento). Aplica a contenido visible, `alt`, `title`, metadatos, JSON-LD y mensajes de WhatsApp. `scripts/validate-data.mjs` y el build las buscan y fallan.
- Palabras correctas: inspiración, fragancia, perfume, preparación.
- **"Inspirado en" siempre junto al nombre:** cada vez que se muestra el nombre de un perfume suelto (tarjetas, Detalle, carrito, resumen del checkout, mensaje de WhatsApp y pedido) va precedido de "Inspirado en" (`nombreInspirado` en `core/format.js`). Los nombres dentro de combos y las migas de pan van sin prefijo; el aviso de marca del pie cubre ese caso.
- No existe "Intense" como producto ni opción. Aparece únicamente dentro de los nombres de 2 perfumes (`armaf-club-de-nuit-intense-man`, `valentino-uomo-born-in-roma-intense`).
- Sin "más vendidos", sin copy de "domicilios en moto", sin menciones a la línea 1.1.
- Aviso legal de marca en el pie (texto exacto en `03-componentes-globales.md`).

## 7. Privacidad y seguridad
- El navegador no guarda ni envía números de tarjeta ni cuentas: el pago se hace por fuera.
- La casilla de autorización de datos es obligatoria para enviar el pedido (ver `08-checkout.md`).
- Cabeceras en `netlify.toml`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` mínima. Sin CSP en v1 (el Pixel complica la política); queda anotado en `PENDIENTES.md`.
- Todo texto del cliente que se muestre en pantalla se inserta con `textContent`, nunca con `innerHTML`.
- No hay secretos en el repositorio ni en el cliente. La URL del webhook es pública por naturaleza; n8n debe tratar todo lo recibido como no confiable (ver `10-integraciones.md`).

## 8. Qué NO se hace en v1
Blog, cupones, estuche de muestras, línea 1.1, Intense, cuentas de usuario, pago en línea, evento de compra desde el navegador, banner de cookies, reseñas inventadas, buscador con sugerencias, comparador, lista de deseos.

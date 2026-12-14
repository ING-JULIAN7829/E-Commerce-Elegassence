# 01 · Reglas de negocio

Los valores numéricos viven en `src/data/config.json`; aquí se explica la lógica.

## RN-01 Catálogo
- Los perfumes salen de `perfumes.json` (hoy 43: 16 masculinos, 17 femeninos, 10 unisex); la cantidad no es fija, ver `AGREGAR-PERFUME.md`. Todos van en la web, incluidos los dos con "Intense" en el nombre (es el nombre del perfume que inspira, no un producto).
- Todos están disponibles por defecto (`disponible: true`). Con `false`: se muestra "Agotado" y no se puede agregar al carrito. No existe estado "bajo pedido" en v1.
- Orden por defecto: campo `orden` (rotación hombre, mujer, unisex, como la página 1 del diseño).

## RN-02 Tamaños y precios
| Tamaño | Precio con descuento | Precio regular (tachado) |
|---|---|---|
| 30 ml | $25.000 | $35.000 |
| 50 ml | $37.000 | $52.000 |
| 100 ml | $60.000 | $84.000 |

Todos los valores están confirmados por Julián (2026-11-20). El precio regular **se cobra de verdad** en los casos de RN-04, por eso es un precio de referencia real.

## RN-03 Destino y mínimos
- Hay dos destinos (`zona`): `bogota` y `nacional` ("Otra ciudad"). Por defecto `bogota`.
- Mínimo para el precio con descuento: **$45.000** en Bogotá y **$100.000** en otras ciudades. Mínimo para envío gratis: **$45.000** en Bogotá y **$150.000** en otras ciudades (`config.zonas.*.minimoDescuento`, `minimoEnvioGratis`, `costoEnvio`).
- La zona la elige el cliente con el selector de destino (carrito y checkout). Se guarda en `localStorage` (`eg_zona`).

## RN-04 Descuento por monto mínimo (opción B)
Definiciones:
- `referencia` = suma de las líneas **calculadas a precio con descuento**: perfumes sueltos a su precio con descuento, combos a su precio fijo, más sobrecostos de envase.
- `descuentoActivo` = `referencia >= minimoDescuento(zona)`; envío gratis = `referencia >= minimoEnvioGratis(zona)`. El envío no cuenta para ningún mínimo.

Reglas:
1. Si `descuentoActivo`: los perfumes sueltos se cobran a **precio con descuento**. El envío es gratis solo si se llega al mínimo de envío gratis (RN-05).
2. Si no: los perfumes sueltos se cobran a **precio regular** y el envío es **"Se confirma por WhatsApp"** (no suma al total).
3. Los combos siempre se cobran a su precio fijo; cuentan para `referencia`.
4. Los sobrecostos de envase nunca llevan descuento.
5. Si el descuento no está activo y hay perfumes sueltos, el carrito muestra el aviso: `Agrega $X más y paga el precio con descuento (ahorras $Y) y envío gratis.` con `X = minimo − referencia` y `Y` = suma de (regular − descuento) × cantidad de los sueltos.
6. Todo se calcula en `pricing.js` con una función pura:
```
calcularCarrito(items, zona, datos) -> {
  zona, minimo, referencia, descuentoActivo,
  lineas: [{ key, tipo, nombre, detalle, cantidad, precioUnitario, sobrecosto,
             totalLinea, precioAplicado: 'descuento'|'regular'|'fijo', tachadoUnitario|null }],
  subtotal, ahorro, ahorroPotencial, faltaParaMinimo, envio: 'gratis'|'por_confirmar', total
}
```
`total = suma de totalLinea + envío` (el envío "por confirmar" de Bogotá no se suma).

Ejemplos que deben ser pruebas automáticas:
| Zona | Carrito | Referencia | Resultado |
|---|---|---|---|
| Bogotá | 1 × 30 ml | $25.000 | No llega a $45.000: paga $35.000, envío por confirmar ("Total sin envío"). Aviso: te faltan $20.000 para envío gratis |
| Bogotá | 2 × 30 ml | $50.000 | Paga $50.000, envío gratis |
| Bogotá | 1 × 50 ml | $37.000 | Paga $52.000, envío por confirmar |
| Bogotá | 1 × 100 ml | $60.000 | Paga $60.000, envío gratis |
| Bogotá | 1 × 30 ml + Trío Esencia | $90.000 | Paga $90.000, envío gratis |
| Otra ciudad | 1 × 100 ml | $60.000 | No llega a $100.000: productos $84.000 + envío $30.000 = $114.000 |
| Otra ciudad | 2 × 100 ml | $120.000 | Productos $120.000 + envío $30.000 = $150.000 (aún no llega a $150.000) |
| Otra ciudad | Trío Elegante solo | $99.000 | Productos $99.000 (precio fijo) + envío $30.000 = $129.000 |
| Otra ciudad | 1 × 100 ml + Trío Esencia | $125.000 | Productos $125.000 + envío $30.000 = $155.000 |

## RN-05 Envío
- Se ofrecen envíos nacionales. Bogotá: domicilio. Otras ciudades: por transportadora (la gestiona Julián por WhatsApp).
- Gratis desde $45.000 (Bogotá) y $150.000 (otras ciudades). Bogotá bajo el mínimo: el costo se confirma por WhatsApp y no se suma. Otra ciudad bajo el mínimo: se suman $30.000 (aprox.) y se confirma el valor exacto por WhatsApp antes del pago.
- No hay pago contra entrega: todo pedido se paga antes del envío.

## RN-06 Tiempos
- Bogotá: preparación y entrega máximo 3 días hábiles.
- Otras ciudades: el tiempo **no está definido**. No se muestra ningún plazo; el texto dice que se confirma por WhatsApp.

## RN-07 Envases
- 30 ml: 1 envase (sin selector). 50 ml: 2 envases. 100 ml: 2 envases.
- El primero de cada tamaño está **incluido**; el segundo puede tener sobrecosto (`sobrecosto` en `envases.json`).
- Hoy nombres, fotos y sobrecostos son provisionales (`provisional: true`).
- El envase seleccionado forma parte de la identidad de la línea del carrito.

## RN-07b Envases en combos
- Cada fragancia de un combo lleva un envase del **tamaño de su espacio** (los de `envases.json`). **No hay envase por defecto ni se muestra uno sin que el cliente lo haya elegido:** incluso en los combos de 30 ml (un solo envase posible, Cristal) hay que elegirlo de forma explícita.
- **Cuándo se elige:** todo combo entra al carrito sin envases (línea *incompleta*). Antes de finalizar el pedido hay que completarlo en la página **Completar combo** (`/completar-combo/`, ver CB-08).
- **Bloqueo:** mientras haya combos incompletos, el botón "Finalizar pedido" del carrito y el botón "Confirmar pedido por WhatsApp" del checkout quedan **deshabilitados**, con el aviso "Completa el detalle de tu combo (envase de cada fragancia) para finalizar." y un botón/enlace "Completar combo". En la barra fija móvil del checkout el botón pasa a decir "Completar combo" y lleva a esa página.
- En la página se elige **un envase por cada fragancia** (modo por defecto, "Elegir por fragancia"). Como atajo hay "Mismo envase para todas" (un envase por tamaño, aplicado a todas las fragancias de ese tamaño), disponible cuando hay tamaños con varias fragancias. Al cambiar de modo se conserva lo ya elegido. Guardar solo se habilita con todo elegido.
- **Precio:** el combo mantiene su precio fijo; el **sobrecosto** de cada envase no incluido se suma por espacio (`precio + Σ sobrecostos`). Cuenta para la `referencia` del mínimo (RN-04) y nunca lleva descuento, igual que en perfumes sueltos. Sin sobrecosto definido (hoy P1) suma $0.
- **Identidad de línea:** `comboId + fragancias (en orden) + envase de cada espacio`. Al guardar los envases la línea cambia de identidad; si ya había otra idéntica se fusionan sumando cantidad. Las líneas guardadas sin `envases` se tratan como incompletas.
- `calcularCarrito` devuelve `combosIncompletos` (claves de línea) y, por línea de combo, `incompleto` y `pendientes`. El detalle de la línea nombra el envase solo donde ya se eligió.

## RN-08 Combos
- Hay 7 combos con precio fijo (ver `combos.json`). El nombre navideño (`nombreCampana`) **no se muestra** en la web.
- Cada espacio lleva una fragancia **distinta**; se pueden mezclar categorías.
- "Por separado" = suma de los precios **sin descuento** (los regulares, los mismos que salen tachados en cada perfume: 30 ml $35.000 · 50 ml $52.000 · 100 ml $84.000) de cada espacio. El precio final del combo es fijo y no cambia. "Ahorras" = por separado − precio del combo; porcentaje con un decimal y coma (por ejemplo `13,3%`).
- Los combos de 2 unidades que se usan en conversaciones de WhatsApp **no** forman parte de la web.

## RN-09 Carrito
- Línea de perfume = `perfumeId + tamaño + envaseId`. Línea de combo = `comboId + fragancias elegidas (en orden) + envase de cada espacio` (RN-07b). Agregar una línea igual suma cantidad.
- Cantidad por línea: de 1 a 10 (`config.carrito.maxCantidadPorLinea`).
- Persistencia en `localStorage` con clave `eg_cart_v1`. Se guardan solo ids y cantidades. Al cargar se descartan líneas cuyo perfume ya no exista o no esté disponible, y se avisa con un toast.
- Se sincroniza entre pestañas con el evento `storage`.

## RN-10 Pago
- Métodos mostrados: Nequi, Transferencia, Daviplata. No hay contraentrega ni efectivo en la web.
- No se paga en la página. Julián confirma el pago por WhatsApp.
- Bold (tarjeta) solo se gestiona por WhatsApp en casos puntuales; no aparece en la web.

## RN-11 Pedido
- El pedido se confirma por WhatsApp al número de pedidos (`config.whatsapp.pedidos`).
- Identificador `pedidoId`: `EG-AAMMDD-XXXX` (4 caracteres aleatorios de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
- Detalle del flujo en `08-checkout.md` y `10-integraciones.md`.

## RN-12 Cambios y garantía
- No hay cambios de producto ni devolución de dinero.
- Único caso atendido: producto entregado en mal estado, con video grabado al recibir, reportado en máximo 24 horas. Texto final en `contenido/cambios-y-entregas.md`.

## RN-13 Datos personales
- Responsable: Elegassence (sin nombre de persona), juliaaan7829@gmail.com, Bogotá D.C.
- Autorización obligatoria con casilla sin marcar. Texto en `08-checkout.md`; política en `contenido/politica-de-datos.md`.

## RN-14 Medición
- Solo el evento **Purchase**, y se envía desde n8n por API de conversiones cuando Julián confirma el pago. El navegador no dispara Purchase (`flags.pixelPurchaseCliente = false`).
- El navegador captura `_fbp`, `_fbc`/`fbclid` y UTM y los incluye en el pedido (ver `10-integraciones.md`).
- Otros eventos (AddToCart, InitiateCheckout) quedan fuera hasta que Julián lo valide con su hermana.

## RN-15 Reseñas y blog
- Reseñas: la sección solo se pinta si `flags.resenas` es `true` y hay datos reales. Por defecto no aparece.
- Blog: fuera de la web. Sin ítem de menú ni sección.

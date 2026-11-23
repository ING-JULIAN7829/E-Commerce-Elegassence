# 10 · Integraciones

## IT-01 Visión general
```
Navegador ──(1) POST pedido──► Webhook n8n ──► Google Sheets (fila "pendiente")
    │
    └──(2) abre wa.me con el mensaje──► WhatsApp de Julián ──► Julián confirma el pago
                                                                    │
                                          n8n marca "pagado" ◄──────┘
                                                │
                                                └──► API de conversiones de Meta (evento Purchase)
```
**Alcance de Claude Code:** el navegador (pasos 1 y 2). **Fuera de alcance:** el flujo de n8n, Google Sheets y la API de conversiones (los configura Julián); aquí queda su contrato.

## IT-02 Envío del pedido al webhook
- Destino: `config.webhookUrl`. Vacío = **modo simulación**: no se envía nada, se imprime el pedido con `console.info('[pedido simulado]', pedido)`.
- Método: `fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido), keepalive: true })` (`integrations/webhook.js`). **El cuerpo es el pedido plano** (IT-03): en n8n llega como `body.cliente.nombre`, `body.items[0].perfumeId`, `body.totales.total`… (ya no hay `body.payload` ni `JSON.parse`).
- CORS: al ser JSON y otro dominio, el navegador hace una petición previa (OPTIONS). El nodo Webhook de n8n la atiende con su opción "Allowed Origins (CORS)" (por defecto `*`; si se restringe, incluir el dominio del sitio y `http://localhost:5173` para pruebas).
- El navegador espera la respuesta como máximo 2,5 s antes de recargar la página (para no cancelar la petición); no la usa. No se reintenta. Si n8n responde distinto de 2xx o falla la red, solo se avisa en la consola del navegador (`[webhook] ...`); el pedido igual se abre en WhatsApp.
- Una sola vez por pedido. No se envían cabeceras personalizadas ni secretos.
- Nota: la versión anterior mandaba un formulario `application/x-www-form-urlencoded` con el JSON en el campo `payload` (`sendBeacon`); se cambió porque n8n espera los campos directamente.

## IT-03 Esquema del pedido (cuerpo JSON de la petición)
```json
{
  "version": 1,
  "pedidoId": "EG-261120-7K3F",
  "creadoEn": "2026-11-20T15:04:05-05:00",
  "origen": {
    "url": "https://elegassence.netlify.app/finalizar-pedido/",
    "referrer": "",
    "fbp": "fb.1.1700000000000.1234567890",
    "fbc": "fb.1.1700000000000.AbCdEf",
    "utm": { "source": "", "medium": "", "campaign": "", "content": "", "term": "" }
  },
  "cliente": { "nombre": "Laura Pérez", "celular": "3001234567", "celularE164": "+573001234567" },
  "envio": { "zona": "bogota", "ciudad": "Bogotá D.C.", "direccion": "Calle 1 # 2-3, Barrio", "costo": "gratis" },
  "pago": { "metodo": "nequi" },
  "items": [
    { "tipo": "perfume", "perfumeId": "versace-eros", "nombre": "Versace Eros", "tamanoMl": 50,
      "envaseId": "e50-2", "envaseNombre": "Envase 2", "cantidad": 1,
      "precioUnitario": 37000, "sobrecosto": 0, "totalLinea": 37000, "precioAplicado": "descuento" },
    { "tipo": "combo", "comboId": "trio-esencia", "nombre": "Trío Esencia", "cantidad": 1,
      "fragancias": [ { "perfumeId": "lattafa-khamrah", "nombre": "Lattafa Khamrah", "tamanoMl": 30, "envaseId": "e30-1", "envaseNombre": "Cristal", "sobrecosto": 0 } ],
      "precioUnitario": 65000, "totalLinea": 65000, "precioAplicado": "fijo" }
  ],
  "totales": { "subtotal": 102000, "descuentoActivo": true, "ahorro": 0, "total": 102000 },
  "consentimiento": { "datos": true, "version": "2026-11-v2", "aceptadoEn": "2026-11-20T15:04:05-05:00" }
}
```
- `envio.costo`: `"gratis"` o `"por_confirmar"`. En perfumes, `envaseNombre`/`sobrecosto` van en el item; en combos van en cada fragancia (envase por espacio, RN-07b) y el item trae el `sobrecosto` total de la línea.
- `origen.fbp` y `fbc`: valor de las cookies `_fbp` y `_fbc`; si `_fbc` no existe y la URL trae `fbclid`, construir `fb.1.{timestamp ms}.{fbclid}`. UTM: de los parámetros de la primera visita (se guardan en `sessionStorage` al cargar cualquier página).
- `pedidoId`: ver RN-11. Es también el `event_id` del evento Purchase.
- `creadoEn` con zona horaria de Bogotá (`-05:00`).
- El pedido se construye **en `integrations/order.js`** (función pura `construirPedido(estado, datos)` con pruebas).

## IT-04 Mensaje de WhatsApp
Número: `config.whatsapp.pedidos`. URL: `https://wa.me/{numero}?text={encodeURIComponent(mensaje)}`.
```
Hola, quiero confirmar mi pedido {pedidoId} 🛍️

*Nombre:* {nombre}
*Celular:* {celular}
*Destino:* {Bogotá D.C. | ciudad}
*Dirección:* {direccion}
*Pago:* {Nequi | Transferencia | Daviplata}

*Pedido:*
• {nombre} {tamaño} ml{ · envase}{ × cantidad} — {precio línea}
• {combo} × {cantidad} — {precio línea}
   - {fragancia 1} ({tamaño} ml · {envase})
   - {fragancia 2} ({tamaño} ml · {envase})

*Productos:* {subtotal}
*Envío:* {Gratis | Se confirma por WhatsApp}
*Total:* {total}
```
- Un solo emoji (🛍️). Importes con formato `$37.000`.
- Si el mensaje codificado supera 1.800 caracteres, se omite la lista de fragancias de los combos y se agrega "Detalle de combos en la web: {pedidoId}".
- El mensaje es una función pura `construirMensajeWhatsApp(pedido)` con pruebas de texto exacto.

## IT-05 Meta Pixel
- Se mantiene el snippet existente (PageView). Sin ID nuevo.
- `flags.pixelPurchaseCliente = false`: el navegador **no** dispara Purchase ni AddToCart ni InitiateCheckout.
- El navegador solo aporta `fbp`, `fbc`, UTM y `pedidoId` en el pedido.

## IT-06 Lo que debe hacer n8n (contrato para Julián)
1. Webhook (POST, JSON): leer los campos directamente de `body` (`body.pedidoId`, `body.cliente`, `body.items`…), **tratar todo como no confiable**.
2. Validar: `version === 1`, `pedidoId` con el patrón `^EG-\d{6}-[A-Z2-9]{4}$`, celular de 10 dígitos que empiece por 3, `items` no vacío, longitudes máximas razonables. Descartar si el campo trampa vino lleno (el navegador ya no envía en ese caso).
3. **Evitar inyección de fórmulas en Sheets:** antes de escribir, si una celda de texto empieza por `=`, `+`, `-` o `@`, anteponer `'`.
4. Evitar duplicados por `pedidoId`.
5. Agregar fila a Google Sheets con estado `pendiente`. Columnas sugeridas: `pedidoId, fecha, estado, nombre, celular, zona, ciudad, direccion, pago, items_texto, items_json, subtotal, descuento_activo, ahorro, envio, total, fbp, fbc, utm_source, utm_medium, utm_campaign, url, consentimiento_version, consentimiento_fecha`.
6. Al confirmar Julián el pago: cambiar `estado` a `pagado` y enviar a Meta (API de conversiones) un evento `Purchase` con `event_id = pedidoId`, `action_source = website`, `event_source_url`, `value = total`, `currency = COP`, `fbp`, `fbc`, y datos de contacto cifrados con SHA-256 (celular sin `+`, por ejemplo `573001234567`; nombre; ciudad; país `co`).
7. Limitar la tasa de peticiones en Traefik/n8n y registrar rechazos.
8. Probar con "Test Events" del Administrador de eventos antes de pautar.

## IT-07 Modo simulación y pruebas
- `webhookUrl` vacío ⇒ simulación. Para probar contra n8n real: poner la URL de prueba de n8n en `config.json` **solo en la rama de pruebas**.
- Pruebas automáticas: `construirPedido`, `construirMensajeWhatsApp`, normalización de celular, `pedidoId`.

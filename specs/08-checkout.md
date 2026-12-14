# 08 · Finalizar pedido

Referencia: `design/desktop/05`, `10-checkout-con-errores`, `11-checkout-completo`, `12-checkout-enviado`, `13-checkout-vacio` y sus versiones móviles.
Página `/finalizar-pedido/`, con `<meta name="robots" content="noindex">` y fuera del sitemap.

## CK-01 Estados de la página
1. **Con ítems:** formulario + resumen.
2. **Carrito vacío:** "Tu carrito está vacío" / "Explora el catálogo o los combos y agrega lo que quieras pedir." + botones "Ver combos" y "Ver el catálogo".
3. **Pedido enviado:** ver CK-06.

## CK-02 Formulario (columna izquierda)
Título: "Finalizar" (300) + "pedido" (500). Tres tarjetas numeradas:

**1 · Tus datos**
| Campo | Reglas | Error |
|---|---|---|
| Nombre completo (placeholder "Tu nombre") | obligatorio, ≥ 3 caracteres | "Escribe tu nombre." |
| Celular (placeholder "Ej. 300 000 0000") | se aceptan espacios, guiones y prefijo +57/57; debe quedar en 10 dígitos y empezar por 3 | "Escribe tu celular." (vacío) · "Escribe un celular válido: 10 dígitos que empiecen por 3." |

**2 · Envío**
- Selector de destino (CG-03): **Bogotá / Otra ciudad**. Es el mismo valor del carrito: cambiarlo aquí lo cambia allí y, si se cambia desde el carrito desplegable estando en esta página, el checkout se actualiza solo (evento `eg:zone-changed`). Al repintarse conserva el foco.
- Dirección de envío (placeholder "Calle, número y barrio"): obligatoria, ≥ 5 caracteres. Error: "Escribe la dirección."
- Ciudad (placeholder "Tu ciudad"): **siempre visible**, como en el diseño. Con "Bogotá" va fija en "Bogotá D.C." y de solo lectura; con "Otra ciudad" queda vacía y es obligatoria. Error: "Escribe la ciudad."
- Texto de apoyo (dinámico):
  - Bogotá: "Domicilio en Bogotá. Preparación y entrega en máximo 3 días hábiles."
  - Otra ciudad: "Envíos nacionales. El tiempo y el costo del envío se confirman por WhatsApp."
  - Siempre una segunda línea con el estado: "Envío gratis en tu pedido." o "Envío gratis desde $45.000 (Bogotá) / $150.000 (otras ciudades)." El resumen muestra siempre Productos, Envío y Total (o "Total estimado" / "Total sin envío").

**3 · Método de pago**
- Tres opciones de radio: Nequi, Transferencia, Daviplata. Error: "Elige un método de pago."
- Texto: "No pagas en esta página. Confirmamos el pago contigo por WhatsApp."

**Autorización de datos** (debajo del método de pago, antes del botón)
- Casilla **sin marcar por defecto**: "Autorizo a Elegassence a tratar mis datos personales para gestionar mi pedido y contactarme por WhatsApp, según la [Política de tratamiento de datos]." (el enlace abre `/politica-de-datos/` en pestaña nueva).
- Error: "Debes aceptar el tratamiento de datos para enviar tu pedido."

**Campo trampa:** un input oculto `sitio_web` (fuera de pantalla, `tabindex="-1"`, `autocomplete="off"`). Si trae contenido, no se envía el pedido y se finge éxito.

## CK-03 Resumen (columna derecha, tarjeta oscura, fija al hacer scroll en desktop)
- "Tu pedido" + botón "Editar carrito" (abre el carrito desplegable).
- Líneas: nombre `× cantidad`, detalle (tamaño/envase o fragancias del combo) y precio.
- **Productos (n)**: subtotal. Si hay descuento activo y hay perfumes sueltos: línea "Ahorro por descuento: −$X" (informativa; el subtotal ya lo incluye).
- **Envío**: "Gratis" o "Se confirma por WhatsApp".
- **Total**.
- Si el descuento no está activo y hay perfumes sueltos: el aviso de RN-04.5 con enlace "Seguir comprando".
- Mensaje de error general cuando falla la validación: "Completa los datos marcados para enviar tu pedido." (en rojo suave, sobre el botón).
- Botón **Confirmar pedido por WhatsApp** y debajo: "Se abre WhatsApp con tu pedido listo para enviar."
- Enlaces pequeños: "Al confirmar aceptas la [política de cambios y entregas]."

Móvil: el resumen va después del formulario. Para que el total y el botón estén siempre al alcance, una barra inferior fija muestra el total y el botón "Confirmar pedido por WhatsApp"; si hay errores, el foco va al primer campo inválido.

## CK-03b Combos incompletos (RN-07b)
Si el carrito tiene combos sin envases elegidos: la línea del resumen muestra "Falta elegir los envases. Completar combo", sobre el botón aparece "Completa el detalle de tu combo (elige sus envases) para finalizar el pedido." con enlace a `/completar-combo/` y el botón del resumen queda **deshabilitado** y el de la barra fija móvil pasa a decir "Completar combo" y lleva a esa página (no se puede finalizar desde ninguno). `confirmarPedido` también lo verifica por si se fuerza el clic.

## CK-04 Validación
- Al pulsar el botón se validan todos los campos. Los que fallen se marcan en rojo con su mensaje (`aria-invalid="true"`, `aria-describedby`), el foco va al primer inválido y aparece el mensaje general.
- Los errores de un campo desaparecen cuando el campo se corrige (validación al salir del campo y al escribir).
- El nombre y el celular se recortan (`trim`). El celular se normaliza a 10 dígitos para el pedido y al formato E.164 (`+57…`) para el campo `celularE164`.

## CK-05 Confirmar pedido (flujo exacto)
Al pulsar el botón con todo válido, **en el mismo manejador del clic** (para que los navegadores móviles no bloqueen la ventana):
1. Deshabilitar el botón (evitar doble envío).
2. Construir el objeto de pedido (ver `10-integraciones.md`), recalculado con `calcularCarrito` y con `pedidoId` nuevo.
3. Enviar el pedido al webhook sin esperar respuesta (`navigator.sendBeacon`, con respaldo `fetch` con `keepalive`). Si `webhookUrl` está vacío: solo `console.info` del pedido (modo simulación).
4. Abrir WhatsApp con el mensaje (`window.open(url, '_blank')`; si devuelve `null`, usar `location.href = url`).
5. Guardar en `sessionStorage` el estado "enviado" (`pedidoId`, primer nombre, URL de WhatsApp), vaciar el carrito y mostrar CK-06. **El estado "enviado" solo vale mientras el carrito siga vacío:** si el cliente agrega productos para una compra nueva y vuelve al checkout, se descarta ese estado y se muestra el formulario (antes la pantalla de "Gracias" quedaba pegada toda la sesión y no dejaba hacer otro pedido).
- El éxito **no depende** de que el webhook responda.
- Recargar la página en estado "enviado" no reenvía nada.

## CK-06 Pedido enviado
Tarjeta centrada con ícono de visto: "Gracias, {primer nombre}".
Texto: "Abrimos WhatsApp con tu pedido listo. Envía el mensaje y ahí te confirmamos el pago y coordinamos la entrega."
(El diseño decía "Tu pedido se envió por WhatsApp"; se ajusta porque el pedido solo llega cuando el cliente pulsa enviar en WhatsApp.)
- Muestra "Pedido {pedidoId}".
- Botones: "Seguir comprando" (→ catálogo) y "Abrir WhatsApp de nuevo".
- Con `?` en la URL no se puede forzar este estado; solo se llega desde CK-05.

## Criterios de aceptación
- Enviar el formulario vacío con destino Bogotá muestra los errores de nombre, celular, dirección, método de pago y autorización, y el mensaje general. Con "Otra ciudad" se suma el de ciudad.
- Celular `300 123 4567` se acepta y se envía como `3001234567` / `+573001234567`; `+57 300-123-4567` también; `1234567` da el error de celular válido.
- Con Bogotá, 1 × 30 ml: resumen con precio $35.000, Envío "Se confirma por WhatsApp" y aviso de descuento; con 2 × 30 ml: $50.000, "Gratis" y ahorro $20.000.
- Cambiar a "Otra ciudad" recalcula (descuento desde $100.000, envío gratis desde $150.000) y muestra el campo Ciudad.
- Pulsar dos veces el botón no genera dos pedidos.
- Con el webhook caído el cliente igualmente llega a WhatsApp con el mensaje completo y ve la pantalla de gracias.

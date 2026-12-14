# 03 · Componentes globales

Referencia visual: cualquier captura (encabezado y pie son iguales); carrito en `06-carrito-con-items`, `07-carrito-vacio`.

## CG-01 Banner rotativo (reemplaza el banner fijo)
Barra oscura superior (`--ink`, texto blanco, centrado) que rota los mensajes de `config.banner.mensajes`.
- Rota cada `intervaloMs` (5 s) con fundido corto. Pausa con hover y con foco dentro.
- Con `prefers-reduced-motion: reduce` no rota: muestra el primer mensaje.
- Un solo mensaje visible a la vez. Contenedor con `role="region"` y `aria-label="Avisos"`; `aria-live="off"` para no interrumpir lectores de pantalla.
- Sin JS muestra el primer mensaje (el build lo escribe en el HTML).
- Mensajes iniciales:
  1. "Envíos nacionales. Haz tu pedido por WhatsApp."
  2. "Envío gratis en Bogotá desde $45.000 y a otras ciudades desde $150.000." (en `config.json` lleva los marcadores `{minimoEnvioGratisBogota}` y `{minimoEnvioGratisNacional}`)
  3. "Combos con fragancias distintas: ahorra hasta {N}%." (`N` = mayor ahorro de los combos, redondeado hacia abajo; se calcula en el build, hoy 42; en `config.json` el mensaje lleva `{ahorroMaximoCombos}`)
  4. "Domicilio en Bogotá: preparación y entrega en máximo 3 días hábiles."

Criterios: en 5 s cambia al siguiente; al pasar el mouse se detiene; con movimiento reducido no cambia; los importes del mensaje 2 salen de `config.zonas` (no escritos a mano).

## CG-02 Encabezado
Desktop (≥ 821 px): enlaces a la izquierda **Inicio · Catálogo · Combos** (sin Blog), logotipo "Elegassence" centrado (Playfair Display, enlaza a Inicio), a la derecha ícono de búsqueda y botón **Carrito** con contador.
- La página activa lleva subrayado y `aria-current="page"`.
- El ícono de búsqueda lleva a `/catalogo/?foco=buscar` y enfoca el campo de búsqueda.
- El contador muestra la suma de cantidades; se oculta si es 0; se actualiza con `eg:cart-changed` y anuncia el cambio en una región `aria-live="polite"` oculta visualmente.

Móvil (≤ 820 px): hamburguesa a la izquierda, logotipo centrado, a la derecha búsqueda y carrito (solo ícono + contador, sin la palabra "Carrito").

### Menú móvil (no está diseñado; lo define este spec)
- Botón hamburguesa con `aria-expanded` y `aria-controls`.
- Abierto: panel a todo el ancho bajo el encabezado, fondo blanco, enlaces grandes (Inicio, Catálogo, Combos) y al final "Escríbenos por WhatsApp" (enlace a `wa.me`).
- Se cierra con Esc, al tocar fuera, al elegir un enlace o al abrir el carrito. El foco vuelve al botón.
- Sin scroll del fondo mientras está abierto.

## CG-03 Selector de destino
Control segmentado de dos opciones: **Bogotá** y **Otra ciudad**, con la etiqueta "Envío a:". Aparece en el carrito y en el checkout (misma fuente: `zone.js`).
- Cambiarlo guarda `eg_zona`, dispara `eg:zone-changed` y recalcula precios y avisos.
- Debe ser operable con teclado (grupo de radios) y tener `aria-label="Destino del envío"`.

## CG-04 Carrito desplegable
Panel que sale del botón Carrito (no es una página).
- Desktop: tarjeta flotante de unos 420 px anclada bajo el botón, con sombra. Móvil: hoja a pantalla completa bajo el encabezado.
- Estructura: cabecera fija ("Tu carrito" + cerrar) · zona con scroll (líneas y aviso de descuento RN-04.5) · pie fijo (subtotal, "El envío se confirma al finalizar el pedido.", "Finalizar pedido" y "Seguir comprando"). **El carrito no pide el destino**: Bogotá / Otra ciudad se elige y confirma en el checkout (el valor guardado, por defecto Bogotá, solo se usa para calcular el mínimo). Con combos incompletos "Finalizar pedido" queda deshabilitado, aparece "Completa el detalle de tu combo (envase de cada fragancia) para finalizar." y un botón "Completar combo" a `/completar-combo/` (RN-07b). En móvil ocupa toda la pantalla con el contenido centrado (máx. 560px) y en escritorio es un panel de 440px; las líneas son tarjetas con miniatura, nombre, botón de quitar, detalle, cantidad y precio, con 16px de separación.
- Cada línea: miniatura (marcador), nombre, detalle (por ejemplo `50 ml · Envase 2`, o las fragancias del combo), selector de cantidad (− n +, mínimo 1, máximo 10), precio de la línea y botón quitar (ícono papelera con `aria-label="Quitar {nombre}"`). Si la línea está a precio regular y hay descuento posible, no se tacha nada; el aviso lo explica.
- Estado vacío: "Tu carrito está vacío. Agrega perfumes o un combo para empezar." + botón "Ver el catálogo". "Finalizar pedido" no aparece.
- Subtotal = suma de `totalLinea` (RN-04). Debajo, en pequeño: `Envío: Gratis` o `Envío: se confirma por WhatsApp`.
- Comportamiento: abre/cierra con el botón; Esc cierra; clic fuera cierra; al abrir, el foco va al título; al cerrar, vuelve al botón; foco atrapado dentro mientras está abierto; en móvil bloquea el scroll del fondo.
- Agregar un producto desde cualquier pantalla **no** abre el panel: incrementa el contador y muestra un toast.

Criterios: agregar 2 × 30 ml en Bogotá muestra subtotal $50.000 y "Envío: Gratis"; quitar uno muestra subtotal $35.000, el aviso "Agrega $20.000 más…" y "Envío: se confirma por WhatsApp"; recargar la página conserva el carrito; abrir en dos pestañas y cambiar una actualiza la otra.

## CG-05 Toast
Mensaje breve abajo al centro (móvil) o abajo a la derecha (desktop), 3 s, `role="status"`. Textos: "Agregado al carrito", "Combo agregado al carrito", "Quitamos del carrito un perfume que ya no está disponible".

## CG-06 Pie de página
Fondo `--ink`, logotipo, columnas y fila inferior. Cambios respecto al diseño: se quitan los enlaces sin destino.
- **Servicio al cliente:** "Contacta con nuestro equipo para resolver tus dudas." + enlace "Escríbenos por WhatsApp" (`+57 3212760061`).
- **Compra:** Catálogo, Combos.
- **Ayuda:** Cambios y entregas, Política de datos.
- **Síguenos:** Instagram y TikTok (`config.redes`).
- Fila inferior: "© 2026 Elegassence Colombia. Todos los derechos reservados." · "Política de privacidad" (→ `/politica-de-datos/`) · "+57 3212760061".
- Aviso de marca, en texto pequeño: "Elegassence es una marca independiente. Los nombres de perfumes y casas se mencionan solo para indicar la inspiración de cada fragancia; no tenemos relación con sus titulares."
- Se eliminan: Nuestra historia, Aliados comerciales, Accesibilidad, Región y lenguaje, Términos de uso, Blog.

## CG-07 Tarjeta de perfume (se usa en Inicio, Catálogo y Detalle relacionados)
Referencia: `02-catalogo` y `01-inicio`.
- Imagen (marcador) enlazada al detalle, etiqueta de categoría ("Fragancia masculina"), nombre (enlazado), selector de tamaño con chips 30/50/100 ml (grupo de radios, 30 ml por defecto), precio con descuento grande, precio regular tachado, botón "Agregar al carrito".
- Cambiar el tamaño actualiza precio y tachado desde `config.precios`.
- "Agregar al carrito" agrega 1 unidad, tamaño elegido, **envase incluido** del tamaño; muestra toast.
- Si `disponible: false`: etiqueta "Agotado" y botón deshabilitado.
- En el detalle (relacionados) la tarjeta muestra "Desde $25.000" con tachado y sin selector (como la captura 03).
- El precio tachado lleva `<s>` y texto accesible: "Precio regular $35.000".

## CG-08 Aviso de descuento
Línea de apoyo, discreta, bajo el precio en Detalle y bajo el subtítulo de Catálogo: "Precio con descuento en compras desde $45.000 en Bogotá o $100.000 en otras ciudades." Los importes salen de `config.zonas`.

## CG-09 Marcadores de imagen y video
Los hace un único componente `placeholder` (clase `.ph`): caja con proporción fija, silueta y `data-file="img/perfumes/versace-eros-1.webp"`. Siempre con `width`/`height` o `aspect-ratio` para evitar saltos de diseño.

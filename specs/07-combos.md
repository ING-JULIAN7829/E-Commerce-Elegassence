# 07 · Combos

Referencia: `design/desktop/04-combos-desktop.png`, `08-combos-error-sin-elegir`, `09-combos-error-repetidas` y sus versiones móviles.

## Encabezado
Título: "Llévate más," (300) + "paga menos" (500). Subtítulo: "Siete combos con fragancias distintas. Elige uno, escoge tus fragancias y agrégalo al carrito."

## CB-01 Filtros por composición
Chips: **Todos · 30 ml · 50 ml · 100 ml · Mezcla de tamaños**. Filtran las tarjetas:
- 30 ml: Trío Esencia, Seis Esencias. 50 ml: Trío Elegante, Cuarteto Elegante. 100 ml: Trío de Lujo. Mezcla: Trilogía Elegassence, Selección Elegassence.
- Se derivan de `espacios` (todos iguales = ese tamaño; distintos = mezcla); no se escriben a mano.

## CB-02 Tarjetas de combo
Cuadrícula de 2 columnas en desktop (1 en móvil) junto al panel "Arma tu combo". Cada tarjeta:
- Insignia con la composición (`3 × 30 ml`, `30 + 50 + 100 ml`, `2 × 50 + 1 × 30 ml`), imagen (marcador), nombre, descripción corta (ver IN-03), precio grande, "por separado" tachado y `Ahorras $10.000 (13,3%)`.
- Botón "Elegir este combo". El elegido tiene borde oscuro y el botón dice "Combo elegido".
- Por defecto está elegido el primero (Trío Esencia), o el de `?combo={id}`.

## CB-03 Panel "Arma tu combo" (derecha, fondo oscuro)
- Título "Arma tu combo", nombre del combo y descripción ("3 fragancias distintas de 30 ml.").
- Un selector por espacio con etiqueta `Fragancia {n} · {tamaño} ml` y la opción inicial "Elige una fragancia". Las opciones son todos los perfumes disponibles, ordenados por nombre y agrupados (`optgroup`) en Mujer, Hombre y Unisex.
- Nota: "Cada fragancia del combo debe ser distinta."
- **Envases (RN-07b):** el panel ya no pide envases. Debajo de las fragancias, si el combo tiene espacios con varios envases, una nota: "El envase de cada fragancia lo eliges desde el carrito, antes de finalizar el pedido." Los envases se eligen en la página Completar combo (CB-08).
- Resumen: **Por separado** (tachado) = suma de los precios sin descuento de cada espacio (RN-08); **Ahorras** = diferencia; **Total del combo** = precio fijo (los sobrecostos de envase se muestran en Completar combo).
- Botón "Agregar combo al carrito".
- Sin combo elegido (no ocurre por defecto, pero se contempla): "Elige un combo de la lista para escoger tus fragancias."

## CB-04 Validación
Al pulsar "Agregar combo al carrito":
1. Si falta alguna fragancia: error "Elige las {n} fragancias para agregar el combo." (por ejemplo "Elige las 3 fragancias…"), se marcan en rojo los selectores vacíos y no se agrega.
2. Si hay fragancias repetidas: error "Cada fragancia del combo debe ser distinta.", se marcan en rojo los selectores repetidos y no se agrega.
3. Si todo es válido: se agrega la línea de combo (con las fragancias en el orden elegido), toast "Combo agregado al carrito", se limpian los selectores y se mantiene el combo elegido.
- Los errores se asocian con `aria-describedby`, se anuncian con `role="alert"` y desaparecen al cambiar un selector.
- No se deshabilitan las opciones repetidas: la validación es el mecanismo (como en el diseño).

## CB-05 Línea de combo en el carrito
Nombre del combo, fragancias separadas por comas en una línea de detalle; el envase va entre paréntesis solo en los espacios donde el cliente lo eligió (por ejemplo "Lattafa Khamrah (Ébano), Lattafa Yara (Esfera)"), nunca para los de envase único. Si faltan envases: "Falta elegir los envases. Completar combo" (enlace a CB-08), cantidad y precio (fijo + sobrecostos de envase). Dos combos con las mismas fragancias en el mismo orden **y los mismos envases** se fusionan sumando cantidad.

## CB-08 Completar combo (`/completar-combo/`, noindex, fuera del sitemap)
- Se llega desde el carrito, el checkout o el toast tras agregar un combo, con `?linea={clave}`; sin parámetro toma el primer combo incompleto. Sin combos incompletos muestra "No hay combos por completar" con botones "Finalizar pedido" y "Ver combos".
- Panel oscuro "Detalle de tu combo": nombre del combo, lista de fragancias con su tamaño, sección **Envases** (por defecto un grupo de tarjetas por cada fragancia, con foto, nombre y "Incluido" / `+ $X`; atajo "Mismo envase para todas"), resumen (precio del combo, "Envases con costo adicional" si hay, total × cantidad) y botón **Guardar envases y continuar**, deshabilitado hasta elegir todo ("Elige el envase en cada grupo para continuar."). Todo es apilado, centrado y con el mismo espaciado (16px) en cualquier ancho desde 320px.
- Al guardar: toast "Envases guardados" y se va al siguiente combo incompleto o, si no quedan, a `/finalizar-pedido/`.
- Con envase de la línea ya completo no se vuelve a pedir; el cliente puede quitar el combo y agregarlo de nuevo para cambiarlo.

## CB-06 Móvil
- Orden: filtros (chips con scroll horizontal) → tarjetas (1 columna) → panel "Arma tu combo" al final.
- Al elegir un combo, la página se desplaza suavemente hasta el panel (sin animación si hay `prefers-reduced-motion`) y el foco va al primer selector.

## CB-07 SEO
`<title>`: "Combos de perfumes · Elegassence". Una `<h1>`. JSON-LD opcional `ItemList`.

## Criterios de aceptación
- Trío Esencia sin elegir nada → "Elige las 3 fragancias para agregar el combo." y no cambia el carrito.
- Dos selectores con la misma fragancia → "Cada fragancia del combo debe ser distinta."
- Tres fragancias distintas → línea "Trío Esencia × 1 — $65.000" con las tres fragancias; el contador sube 1.
- Trío Esencia muestra Por separado $105.000, Ahorras $40.000 (38,1%), con precio final $65.000. Seis Esencias muestra Por separado $210.000, Ahorras $90.000 (42,9%).
- El filtro "Mezcla de tamaños" deja 2 combos.

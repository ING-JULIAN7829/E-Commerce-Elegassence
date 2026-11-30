# Elegassence — vistas del diseño web

Origen: https://claude.ai/artifact/9W4F8LSRp5yoF7iPrHvPNC (diseño aprobado 2026-11-19).
Sitio multipágina (no SPA). Imágenes y videos son marcadores de posición con nombre de archivo real.

## Contenido
- `diseno-vistas.pdf`: todas las vistas en un solo archivo (45 páginas, cada una con título). Desktop en tramos de 1.700 px; móvil en columnas de 390 px lado a lado.
- `desktop/` (1440 px de ancho) y `movil/` (390 px de ancho, captura a 2x): los mismos PNG sueltos y completos.
- `fuentes/`: los 5 `.dc.html` del diseño (referencia de estructura, tokens y estados; necesitan el runtime del artifact para abrirse).

## Vistas (cada una en desktop y móvil)
| # | Vista | Notas |
|---|---|---|
| 01 | Inicio | Carrusel en el slide 1; los otros 2 slides no están capturados. |
| 02 | Catálogo, página 1 | 43 perfumes, 12 por página. |
| 03 | Detalle de perfume | Versace Eros, 30 ml (estado inicial). |
| 04 | Combos | 7 packs y panel "Arma tu combo". |
| 05 | Finalizar pedido | Con 2 ítems, formulario vacío. |
| 06 | Carrito desplegable con ítems | Sale del botón "Carrito" del encabezado. |
| 07 | Carrito desplegable vacío | |
| 08 | Combos, error: faltan fragancias | "Elige las 3 fragancias para agregar el combo." |
| 09 | Combos, error: fragancias repetidas | "Cada fragancia del combo debe ser distinta." |
| 10 | Checkout con errores | Campos obligatorios en rojo y mensaje en el resumen. |
| 11 | Checkout completo | Datos y pago elegidos. |
| 12 | Checkout: pedido enviado | Pantalla de gracias. |
| 13 | Checkout con carrito vacío | |
| 14 | Catálogo, página 2 | |
| 15 | Catálogo sin resultados | |
| 16 | Detalle: 100 ml con envase elegido | Sección "Elige tu envase" con 3 opciones. |

## Cómo se generaron
Cada estado se obtuvo ejecutando los manejadores reales del diseño (por ejemplo, el clic en "Confirmar pedido" sin datos para el error del checkout) y capturando en Chrome. No se capturan hover, foco ni animaciones.

## Qué no está diseñado en móvil (lo define el spec)
- El menú hamburguesa del encabezado no tiene estado abierto.
- En móvil el encabezado oculta la palabra "Carrito" y deja solo ícono y contador.
- Los filtros del catálogo se apilan arriba de los productos y no se colapsan.
- No hay diseño de tablet; el único punto de quiebre es 820 px.

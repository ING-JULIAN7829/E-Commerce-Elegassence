# 05 · Catálogo

Referencia: `design/desktop/02-catalogo-desktop.png`, `14-catalogo-pagina-2`, `15-catalogo-sin-resultados`, y sus versiones en `design/movil/`.

## Encabezado de página
- Título: "Nuestro" (300) + "catálogo" (500). Subtítulo: "Elige el perfume, el tamaño y agrégalo al carrito." Botón "Ver combos" a la derecha (→ `/combos/`).
- Debajo del subtítulo, el aviso CG-08.
- Campo de búsqueda con ícono: placeholder "Buscar productos…".

## CA-01 Filtros (columna izquierda en desktop, panel "Filtrar por")
- **Categoría** (radios): Todos los perfumes · Fragancias femeninas · Fragancias masculinas · Fragancias unisex.
- **Aroma** (casillas, selección múltiple): Floral · Amaderado · Fresco · Dulce · Especiado.
- **Tamaños** (informativo): 30 ml $25.000 · 50 ml $37.000 · 100 ml $60.000 (desde `config.precios`).
- Botón "Limpiar filtros".

Lógica: un perfume aparece si cumple la categoría **y** (si hay aromas marcados) tiene **al menos uno** de ellos **y** coincide con la búsqueda.

## CA-02 Búsqueda
- Coincide con nombre, casa y notas (`notasTags`), sin distinguir mayúsculas ni tildes ("lancome" encuentra "Lancôme").
- Se aplica con 150 ms de retraso (debounce). Escape limpia el campo.
- `/catalogo/?foco=buscar` enfoca el campo al cargar.

## CA-03 Listado y paginación
- Orden por `orden` ascendente.
- 12 por página: con 43 perfumes son 4 páginas (12, 12, 12, 7).
- Texto de conteo: `Mostrando 1–12 de 43 perfumes` (usa el total filtrado).
- Paginación: "Anterior", números y "Siguiente". Página actual con `aria-current="page"`. "Anterior" deshabilitado en la primera y "Siguiente" en la última. Cambiar de página lleva al inicio del listado.
- Cualquier cambio de filtro o búsqueda vuelve a la página 1.
- Cuadrícula: 3 columnas ≥ 1100 px, 2 columnas entre 821 y 1100 px, 2 columnas en móvil (≥ 360 px) o 1 columna por debajo de 360 px.

## CA-04 Estado en la URL
`/catalogo/?categoria=femeninas&aroma=dulce,floral&q=yara&pagina=2`
- Se actualiza con `history.replaceState` al filtrar y con `pushState` al paginar; el botón Atrás debe funcionar.
- Al abrir una URL con parámetros, los controles reflejan ese estado. Parámetros inválidos se ignoran.
- Con JS desactivado se muestra la página 1 sin filtros (el build deja el HTML de las primeras tarjetas).

## CA-05 Tarjeta
Usa CG-07. En el catálogo el tamaño elegido en una tarjeta no afecta a las demás.

## CA-06 Sin resultados
Mensaje centrado: "No encontramos perfumes con esos filtros" y "Prueba con otro aroma o con otra categoría." + botón "Limpiar filtros".

## CA-07 Móvil (no diseñado; lo define este spec)
- Buscador arriba, luego un botón/`<details>` **"Filtrar por (n)"**, donde `n` es la cantidad de filtros activos. Cerrado por defecto; al abrir muestra categoría, aroma y "Limpiar filtros".
- Un solo punto de quiebre (820 px).

## CA-08 Rendimiento
- Solo se pinta una página de tarjetas a la vez.
- Imágenes con `loading="lazy"` salvo las 3 primeras; `width`/`height` definidos.
- El filtrado corre en memoria sobre `perfumes.json` (≈30 KB, se carga una vez).

## CA-09 SEO
`<title>`: "Catálogo de perfumes inspirados · Elegassence". Una sola `<h1>`. Enlaces de paginación como `<a href="?pagina=2">` para que se puedan seguir.

## Criterios de aceptación
- Con "Fragancias femeninas" activo se muestran 18 perfumes en 2 páginas.
- Con "Dulce" + "Floral" activos se muestran los perfumes que tengan al menos uno de los dos aromas.
- Buscar "yara" muestra 4 perfumes (Lattafa Yara, Tous, Candy y Moi).
- Buscar "xyz" muestra el estado sin resultados.
- Recargar `/catalogo/?categoria=unisex&pagina=1` conserva el filtro.
- Agregar desde una tarjeta con tamaño 50 ml agrega `perfumeId + 50 + e50-1`.

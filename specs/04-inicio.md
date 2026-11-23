# 04 · Inicio

Referencia: `design/desktop/01-inicio-desktop.png`, `design/movil/01-inicio-movil.png`. Solo el slide 1 del carrusel está capturado; los otros dos se definen aquí.

## Secciones (en orden)
1. Hero con carrusel.
2. Recomendados para ti.
3. Combos (teaser).
4. Franja informativa.
5. Comprar es así de fácil.
6. Reseñas (solo si hay datos reales; ver RN-15).
7. Pie. **No hay sección de blog.**

## IN-01 Hero (carrusel de 3 slides)
Alto de pantalla en desktop (mín. 700 px) y alto de pantalla en móvil; fondo oscuro; texto abajo a la izquierda; controles abajo.
| Slide | Título | Texto | Medio |
|---|---|---|---|
| 1 | Perfumes para cada día | Hombre, mujer y unisex. | Video de fondo `videos/intro.mp4` (marcador) |
| 2 | Combos con fragancias distintas | Elige tus fragancias y ahorra hasta 20%. | Imagen de campaña `img/hero/combos*.webp`. **Escritorio (≥ 821px):** la imagen se ve entera y centrada (`contain`), sin degradado ni difuminado, sobre un fondo liso del color de sus bordes; el título, el texto y los botones van en una barra oscura a todo lo ancho en la parte baja del hero (sobre la zona baja de la imagen, que solo repite su precio y su "Pídelo ahora"), entre los puntos y las flechas del carrusel. **Celular:** la imagen cubre el hero (`cover`) y el texto va abajo sobre un degradado oscuro. Fuente original en `design/fuentes/hero/ImagenHero.jpg` |
| 3 | Encuentra tu aroma | Filtra por categoría y aroma en el catálogo. | Foto o video de campaña (marcador) |

(El slide 2 del diseño decía "Combos de dos fragancias", pero los combos de la web son de 3 o más. Se corrige.)

- Dos botones siempre visibles: **Ver perfumes** (→ `/catalogo/`) y **Ver combos** (→ `/combos/`).
- Controles: puntos (el activo se alarga), botón pausa/reproducir, anterior y siguiente.
- Autoavance cada 6 s. Se detiene con hover, foco dentro y botón pausa. Con `prefers-reduced-motion` no avanza solo.
- Accesibilidad: `role="region"`, `aria-roledescription="carrusel"`, `aria-label="Destacados de Elegassence"`; cada slide con `aria-label="1 de 3"`; los slides no visibles llevan `visibility:hidden`.
- Solo el slide 1 usa `<h1>`; los otros usan `<h2>`.
- Video: `muted`, `loop`, `playsinline`, `preload="metadata"`, con `poster`. No se carga si `navigator.connection.saveData` es `true`. Siempre debe haber una imagen de respaldo. El LCP debe ser el texto o el póster, nunca el video.
- Swipe táctil entre slides en móvil.

Criterios: al cargar se ve el slide 1; los botones llevan a las páginas correctas; la pausa detiene el avance; con teclado se puede recorrer todo.

## IN-02 Recomendados para ti
Título de dos pesos: "Recomendados" (300, `--subtle`) + "para ti" (500).
- Tres mosaicos grandes tipo pestañas: **Hombre**, **Mujer**, **Unisex**. Seleccionado: borde oscuro. Por defecto Hombre.
- Debajo, 3 tarjetas de perfume (CG-07) según `config.recomendados[categoria]`.
- Botón "Ver todo el catálogo" (→ `/catalogo/`) y, debajo, en pequeño: "Envíos nacionales. Filtra por categoría y aroma en el catálogo."
- Móvil: los mosaicos se apilan o hacen scroll horizontal sin cortar el texto; las tarjetas pasan a una columna (o carrusel horizontal con `scroll-snap`).
- Accesibilidad: patrón de pestañas (`role="tablist"`, flechas izquierda/derecha).

## IN-03 Combos (teaser)
Título: "Combos," (300) + "más fragancias por menos" (500). Subtítulo: "Cada combo lleva fragancias distintas. Tú eliges cuáles y pagas menos que por separado."
- 3 tarjetas según `config.combosInicio` (Trío Esencia, Seis Esencias, Trilogía Elegassence): insignia con la composición (`3 × 30 ml`, `30 + 50 + 100 ml`), imagen (marcador), nombre, descripción corta, precio, "por separado" tachado y "Ahorras $X (Y%)".
- Botón "Elegir fragancias" → `/combos/?combo={id}`. Botón secundario "Ver todos los combos" → `/combos/`.
- Descripciones cortas: se generan: "{n} fragancias distintas de {tamaño} ml." o "Una fragancia de cada tamaño, todas distintas." (mezcla 30+50+100) o "Dos de 50 ml y una de 30 ml, todas distintas." (Selección).

## IN-04 Franja informativa
Franja gris con tres textos: "Envíos nacionales", "Pedido directo por WhatsApp", "Filtros por categoría y aroma".

## IN-05 Comprar es así de fácil
Panel gris. Izquierda: título "Comprar es" (300) + "así de fácil" (500) y tres pasos numerados:
1. **Agrega tus perfumes al carrito** · Explora el catálogo y filtra por categoría y aroma.
2. **Déjanos tu nombre** · El carrito recoge tus datos para armar el pedido.
3. **Confirma por WhatsApp** · Tu pedido llega directo a nuestro WhatsApp.
Derecha: marcador de foto o video ("el pedido llegando por WhatsApp").
Móvil: una columna, medio debajo de los pasos.

## IN-06 Reseñas
Título: "Lo que dicen" (300) + "quienes ya compraron" (500). Cuadrícula de reseñas (foto, 5 estrellas, texto, nombre) desde `src/data/resenas.json`.
- **Solo se pinta si `flags.resenas` es `true` y el archivo tiene reseñas reales con permiso.** En caso contrario la sección no existe en el HTML.
- No se generan ni se rellenan reseñas.

## IN-07 SEO del Inicio
`<title>`: "Elegassence · Perfumes inspirados en Bogotá". Descripción: "Perfumes inspirados en grandes casas, preparados por pedido en Bogotá. Elige tu fragancia, arma tu combo y pide por WhatsApp." JSON-LD `Organization` (nombre, URL, redes, teléfono).

// Imágenes con respaldo de formatos (QA-02): cada imagen existe en AVIF (la más liviana), WebP y
// JPG con el mismo nombre. Se sirven con <picture>: el navegador usa la primera que entienda y el
// JPG queda como respaldo. En los datos y en el código se escribe UNA ruta (la .webp, p. ej.
// "img/combos/trio-esencia.webp") y de ahí se derivan las otras dos; scripts/generar-imagenes.py
// las crea y el build falla si falta alguna.

const SIN_EXTENSION = /\.(avif|webp|jpe?g|png)$/i;

// Las imágenes se sirven con caché de un año (immutable). Para poder cambiarlas, cada URL lleva
// `?v=<huella>`: el build calcula la huella de src/img/ y la guarda en config.json (`versionImagenes`).
let sufijoVersion = '';

/** Fija la huella de versión que se agrega a cada URL de imagen (build y navegador). */
export function fijarVersionImagenes(version) {
  sufijoVersion = version ? `?v=${version}` : '';
}

/** Ruta sin extensión: "img/combos/trio-esencia.webp" → "img/combos/trio-esencia". */
export function rutaBase(ruta) {
  return ruta.replace(SIN_EXTENSION, '');
}

/** Rutas de los 3 formatos de una imagen. */
export function rutasDeFormatos(ruta) {
  const base = rutaBase(ruta);
  return { avif: `${base}.avif`, webp: `${base}.webp`, jpg: `${base}.jpg` };
}

function escaparAtributo(valor) {
  return String(valor).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function srcset(base, ext, anchos) {
  // `anchos` = [640, 1280, 1920]: el mayor usa el nombre base y los demás llevan "-{ancho}".
  const mayor = Math.max(...anchos);
  return [...anchos]
    .sort((a, b) => a - b)
    .map((w) => `/${base}${w === mayor ? '' : `-${w}`}.${ext}${sufijoVersion} ${w}w`)
    .join(', ');
}

/**
 * HTML de un <picture> con AVIF → WebP → JPG.
 * @param {{ruta: string, alt?: string, width?: number, height?: number, clase?: string,
 *   cargar?: 'lazy'|'eager', prioridad?: 'high', sizes?: string, anchos?: number[]}} opciones
 *   `clase` va en el <img> (así los estilos de siempre siguen funcionando). `anchos` activa srcset.
 */
export function htmlImagen({ ruta, alt = '', width, height, clase = '', cargar = 'lazy', prioridad, sizes, anchos }) {
  const base = rutaBase(ruta);
  const conSizes = sizes ? ` sizes="${escaparAtributo(sizes)}"` : '';
  const fuente = (ext, tipo) =>
    `<source type="${tipo}" srcset="${anchos ? srcset(base, ext, anchos) : `/${base}.${ext}${sufijoVersion}`}"${conSizes}>`;
  const atributos = [
    `src="/${base}.jpg${sufijoVersion}"`,
    anchos ? `srcset="${srcset(base, 'jpg', anchos)}"` : '',
    conSizes.trim(),
    `alt="${escaparAtributo(alt)}"`,
    width ? `width="${width}"` : '',
    height ? `height="${height}"` : '',
    clase ? `class="${escaparAtributo(clase)}"` : '',
    cargar === 'lazy' ? 'loading="lazy"' : '',
    prioridad ? `fetchpriority="${prioridad}"` : '',
    'decoding="async"',
  ]
    .filter(Boolean)
    .join(' ');
  return `<picture>${fuente('avif', 'image/avif')}${fuente('webp', 'image/webp')}<img ${atributos}></picture>`;
}

/** Igual que `htmlImagen`, pero devuelve el elemento <picture> (solo en el navegador). */
export function crearImagen(opciones) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = htmlImagen(opciones);
  return plantilla.content.firstElementChild;
}

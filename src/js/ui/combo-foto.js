// Foto de una tarjeta de combo: la imagen `combo.imagen` (detectada por el build desde
// src/img/combos/{id}.webp, con sus variantes .avif y .jpg) o, si aún no hay foto, el marcador `.ph`.
import { crearImagen } from '../core/imagen.js';

export function crearFotoCombo(combo) {
  if (!combo.imagen) {
    const ph = document.createElement('div');
    ph.className = 'ph';
    ph.dataset.file = `img/combos/${combo.id}.webp`;
    return ph;
  }
  return crearImagen({ ruta: combo.imagen, alt: `Combo ${combo.nombre}`, width: 1000, height: 1339, clase: 'combo-tarjeta__foto' });
}

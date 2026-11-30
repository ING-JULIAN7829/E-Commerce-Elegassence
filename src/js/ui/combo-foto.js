// Foto de una tarjeta de combo: la imagen `combo.imagen` (detectada por el build desde
// src/img/combos/{id}.webp, con sus variantes .avif y .jpg) o, si aún no hay foto, el marcador `.ph`.
import { crearImagen } from '../core/imagen.js';
import { nombreCombo } from '../core/combos.js';

export function crearFotoCombo(combo) {
  if (!combo.imagen) {
    const ph = document.createElement('div');
    ph.className = 'ph';
    ph.dataset.file = `img/combos/${combo.id}.webp`;
    return ph;
  }
  const foto = crearImagen({ ruta: combo.imagen, alt: `Combo ${nombreCombo(combo)}`, width: 1000, height: 1339, clase: 'combo-tarjeta__foto' });
  // Cada foto se recorta distinto dentro del recuadro 4:3 (las hay verticales y cuadradas):
  // `posicionImagen` en combos.json, p. ej. "50% 70%" (por defecto el CSS usa "50% 74%").
  if (combo.posicionImagen) foto.querySelector('img').style.objectPosition = combo.posicionImagen;
  return foto;
}

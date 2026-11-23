// Foto de una tarjeta de combo: la imagen `combo.imagen` (detectada por el build desde
// src/img/combos/{id}.webp) o, si aún no hay foto, el marcador `.ph`.
export function crearFotoCombo(combo) {
  if (!combo.imagen) {
    const ph = document.createElement('div');
    ph.className = 'ph';
    ph.dataset.file = `img/combos/${combo.id}.webp`;
    return ph;
  }
  const img = document.createElement('img');
  img.className = 'combo-tarjeta__foto';
  img.src = `/${combo.imagen}`;
  img.alt = `Combo ${combo.nombre}`;
  img.width = 1000;
  img.height = 1339;
  img.loading = 'lazy';
  img.decoding = 'async';
  return img;
}

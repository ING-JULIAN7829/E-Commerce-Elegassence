// Píxel de Meta: único evento del navegador además de PageView (que está en head-comun.html).
// InitiateCheckout se envía una sola vez por carrito y sin datos personales. Purchase sale solo desde n8n.

const PREFIJO_MARCA = 'eg_ic_';

/** Firma del carrito: ids de línea + cantidades, ordenados (no depende del orden en que se agregaron). */
export function firmaDelCarrito(lineas) {
  return lineas
    .map((l) => `${l.key}x${l.cantidad}`)
    .sort()
    .join('|');
}

/** Parámetros del evento a partir del resultado de `calcularCarrito` (sin datos personales). */
export function construirParametrosCheckout(resultado) {
  const cantidadPorId = new Map();
  for (const l of resultado.lineas) {
    const id = l.tipo === 'combo' ? l.comboId : l.perfumeId;
    cantidadPorId.set(id, (cantidadPorId.get(id) ?? 0) + l.cantidad);
  }
  return {
    content_type: 'product',
    content_ids: [...cantidadPorId.keys()],
    contents: [...cantidadPorId].map(([id, quantity]) => ({ id, quantity })),
    num_items: resultado.lineas.reduce((suma, l) => suma + l.cantidad, 0),
    value: Math.round(resultado.total),
    currency: 'COP',
  };
}

/**
 * Envía InitiateCheckout si hay píxel y este carrito aún no se envió en la sesión.
 * @returns {boolean} true si se envió.
 */
export function registrarInicioDeCompra(resultado, { fbq = globalThis.fbq, almacen = globalThis.sessionStorage } = {}) {
  if (typeof fbq !== 'function' || resultado.lineas.length === 0) return false;
  const marca = PREFIJO_MARCA + firmaDelCarrito(resultado.lineas);
  try {
    if (almacen?.getItem(marca)) return false;
    almacen?.setItem(marca, '1');
  } catch {
    // Sin sessionStorage (modo privado): se envía igual, aunque podría repetirse al recargar.
  }
  try {
    fbq('track', 'InitiateCheckout', construirParametrosCheckout(resultado));
  } catch {
    return false;
  }
  return true;
}

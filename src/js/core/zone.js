// Destino de envío (zona): valor, persistencia y evento (00-constitucion.md §4, CG-03, RN-03).

const CLAVE_ZONA = 'eg_zona';
const ZONAS_VALIDAS = ['bogota', 'nacional'];
const ZONA_POR_DEFECTO = 'bogota';

let zonaEnMemoria = null;

function leerZonaGuardada() {
  try {
    const valor = localStorage.getItem(CLAVE_ZONA);
    return ZONAS_VALIDAS.includes(valor) ? valor : null;
  } catch {
    return null;
  }
}

function guardarZona(zona) {
  try {
    localStorage.setItem(CLAVE_ZONA, zona);
  } catch {
    // Sin localStorage seguimos solo con el valor en memoria.
  }
}

/** Zona actual: memoria → localStorage (`eg_zona`) → `bogota` por defecto. */
export function obtenerZona() {
  if (zonaEnMemoria) return zonaEnMemoria;
  zonaEnMemoria = leerZonaGuardada() ?? ZONA_POR_DEFECTO;
  return zonaEnMemoria;
}

/** Cambia la zona, la persiste y dispara `eg:zone-changed` en `document` si cambió. */
export function establecerZona(zona) {
  if (!ZONAS_VALIDAS.includes(zona)) {
    throw new Error(`Zona inválida: "${zona}". Debe ser "bogota" o "nacional".`);
  }
  const zonaAnterior = obtenerZona();
  zonaEnMemoria = zona;
  guardarZona(zona);
  if (zonaAnterior !== zona && typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent('eg:zone-changed', { detail: { zona } }));
  }
  return zonaEnMemoria;
}

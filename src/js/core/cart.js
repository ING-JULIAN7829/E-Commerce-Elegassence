// Carrito: identidad de líneas, fusión, límites y persistencia (RN-09). Funciones puras sobre
// un objeto `{ lineas: [...] }`, salvo guardarCarrito/cargarCarrito/escucharCambiosEntrePestanas,
// que tocan `localStorage`/`window` con try/catch (00-constitucion.md §2).

const CLAVE_CARRITO = 'eg_cart_v1';
const CANTIDAD_MINIMA = 1;
const CANTIDAD_MAXIMA_POR_DEFECTO = 10;

function limitarCantidad(cantidad, maxCantidad) {
  return Math.min(maxCantidad, Math.max(CANTIDAD_MINIMA, Math.trunc(cantidad)));
}

export function idLineaPerfume(perfumeId, tamano, envaseId) {
  return `perfume:${perfumeId}:${tamano}:${envaseId}`;
}

/** Identidad de una línea de combo: fragancias en orden y, si se indican, el envase de cada espacio (RN-07b). */
export function idLineaCombo(comboId, fragancias, envases = []) {
  const base = `combo:${comboId}:${fragancias.join(',')}`;
  return envases.length > 0 ? `${base}:${envases.join(',')}` : base;
}

export function crearCarritoVacio() {
  return { lineas: [] };
}

function agregarLinea(carrito, lineaNueva, maxCantidad) {
  const lineas = carrito.lineas.map((linea) => ({ ...linea }));
  const existente = lineas.find((linea) => linea.key === lineaNueva.key);
  if (existente) {
    existente.cantidad = limitarCantidad(existente.cantidad + lineaNueva.cantidad, maxCantidad);
  } else {
    lineas.push({ ...lineaNueva, cantidad: limitarCantidad(lineaNueva.cantidad, maxCantidad) });
  }
  return { lineas };
}

/** Agrega (o fusiona, si ya existe la misma identidad) una línea de perfume. */
export function agregarLineaPerfume(carrito, { perfumeId, tamano, envaseId, cantidad = 1 }, maxCantidad = CANTIDAD_MAXIMA_POR_DEFECTO) {
  const key = idLineaPerfume(perfumeId, tamano, envaseId);
  return agregarLinea(carrito, { key, tipo: 'perfume', perfumeId, tamano, envaseId, cantidad }, maxCantidad);
}

/**
 * Agrega (o fusiona) una línea de combo; `fragancias` debe venir en el orden elegido y `envases`
 * (opcional) trae un id de envase por espacio, en el mismo orden.
 */
export function agregarLineaCombo(carrito, { comboId, fragancias, envases = [], cantidad = 1 }, maxCantidad = CANTIDAD_MAXIMA_POR_DEFECTO) {
  const key = idLineaCombo(comboId, fragancias, envases);
  return agregarLinea(carrito, { key, tipo: 'combo', comboId, fragancias: [...fragancias], envases: [...envases], cantidad }, maxCantidad);
}

export function establecerCantidad(carrito, key, cantidad, maxCantidad = CANTIDAD_MAXIMA_POR_DEFECTO) {
  return {
    lineas: carrito.lineas.map((linea) =>
      linea.key === key ? { ...linea, cantidad: limitarCantidad(cantidad, maxCantidad) } : linea
    ),
  };
}

export function quitarLinea(carrito, key) {
  return { lineas: carrito.lineas.filter((linea) => linea.key !== key) };
}

export function totalUnidades(carrito) {
  return carrito.lineas.reduce((suma, linea) => suma + linea.cantidad, 0);
}

/**
 * Descarta líneas de perfumes que ya no existen o no están disponibles (RN-09).
 * @param {{lineas: any[]}} carrito
 * @param {any[]} perfumes Lista completa de perfumes (perfumes.json).
 * @returns {{carrito: {lineas: any[]}, descartadas: any[]}}
 */
export function depurarCarrito(carrito, perfumes) {
  const disponibles = new Set(perfumes.filter((p) => p.disponible !== false).map((p) => p.id));
  const descartadas = [];
  const lineas = carrito.lineas.filter((linea) => {
    if (linea.tipo !== 'perfume') return true;
    const ok = disponibles.has(linea.perfumeId);
    if (!ok) descartadas.push(linea);
    return ok;
  });
  return { carrito: { lineas }, descartadas };
}

function serializar(carrito) {
  return carrito.lineas.map((linea) =>
    linea.tipo === 'perfume'
      ? { tipo: 'perfume', perfumeId: linea.perfumeId, tamano: linea.tamano, envaseId: linea.envaseId, cantidad: linea.cantidad }
      : { tipo: 'combo', comboId: linea.comboId, fragancias: linea.fragancias, envases: linea.envases ?? [], cantidad: linea.cantidad }
  );
}

function reconstruirLinea(guardada) {
  return guardada.tipo === 'perfume'
    ? { ...guardada, key: idLineaPerfume(guardada.perfumeId, guardada.tamano, guardada.envaseId) }
    : { ...guardada, envases: guardada.envases ?? [], key: idLineaCombo(guardada.comboId, guardada.fragancias, guardada.envases ?? []) };
}

/** Guarda solo ids y cantidades en `localStorage` (clave `eg_cart_v1`). No falla si no hay localStorage. */
export function guardarCarrito(carrito) {
  try {
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(serializar(carrito)));
  } catch {
    // Sin localStorage el carrito sigue funcionando solo en memoria.
  }
}

/** Lee el carrito guardado; devuelve uno vacío si no hay nada o falla la lectura/el JSON. */
export function cargarCarrito() {
  try {
    const crudo = localStorage.getItem(CLAVE_CARRITO);
    if (!crudo) return crearCarritoVacio();
    const lineasGuardadas = JSON.parse(crudo);
    if (!Array.isArray(lineasGuardadas)) return crearCarritoVacio();
    return { lineas: lineasGuardadas.map(reconstruirLinea) };
  } catch {
    return crearCarritoVacio();
  }
}

/** Sincroniza entre pestañas (RN-09): llama `alCambiar(carritoActualizado)` cuando otra pestaña lo modifica. */
export function escucharCambiosEntrePestanas(alCambiar) {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const manejador = (evento) => {
    if (evento.key === CLAVE_CARRITO) alCambiar(cargarCarrito());
  };
  window.addEventListener('storage', manejador);
  return () => window.removeEventListener('storage', manejador);
}

/**
 * Guarda los envases elegidos de una línea de combo (página "Completar combo", RN-07b).
 * La identidad de la línea cambia (incluye los envases), así que se vuelve a calcular la clave y,
 * si ya existe otra línea idéntica, se fusionan sumando cantidad.
 */
export function establecerEnvasesCombo(carrito, key, envases, maxCantidad = CANTIDAD_MAXIMA_POR_DEFECTO) {
  const objetivo = carrito.lineas.find((linea) => linea.key === key && linea.tipo === 'combo');
  if (!objetivo) return carrito;
  const sinObjetivo = { lineas: carrito.lineas.filter((linea) => linea !== objetivo) };
  return agregarLineaCombo(
    sinObjetivo,
    { comboId: objetivo.comboId, fragancias: objetivo.fragancias, envases, cantidad: objetivo.cantidad },
    maxCantidad
  );
}

/** URL de la página "Completar combo" para una línea del carrito. */
export function urlCompletarCombo(key) {
  return `/completar-combo/?linea=${encodeURIComponent(key)}`;
}

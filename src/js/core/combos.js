// Combos (M11): lista normalizada desde data/combos.json y nombre visible según la temporada.
// Funciones puras, sin DOM. La fuente única de combos es src/data/combos.json: ningún nombre, precio ni
// composición de combo se escribe a mano en HTML o JS.

/** Fecha de hoy en Bogotá (America/Bogota) como "AAAA-MM-DD". */
export function fechaBogota(fecha = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}

/**
 * Lista de combos lista para usar. Acepta el archivo `{ temporada, regla, combos }` (o ya un arreglo).
 * A cada combo le agrega `temporada` (para `nombreCombo`) y `orden` (el orden del archivo).
 */
export function listaDeCombos(archivo) {
  if (Array.isArray(archivo)) return archivo;
  const temporada = archivo?.temporada ?? null;
  return (archivo?.combos ?? []).map((combo, i) => ({ ...combo, temporada, orden: i + 1 }));
}

/** ¿Hoy (en Bogotá) rige la temporada? `activa` y fecha de hoy ≤ `hasta`. */
export function temporadaVigente(temporada, hoy = new Date()) {
  if (!temporada?.activa) return false;
  return fechaBogota(hoy) <= temporada.hasta;
}

/**
 * Nombre que ve la clienta: `nombreTemporada` mientras rige la temporada y `nombreMarca` el resto del año.
 * Es la ÚNICA función que se usa donde se muestra el nombre de un combo.
 */
export function nombreCombo(combo, hoy = new Date()) {
  return temporadaVigente(combo.temporada, hoy) && combo.nombreTemporada ? combo.nombreTemporada : combo.nombreMarca;
}

/** Busca un combo por cualquiera de sus slugs (el de temporada o el de marca). */
export function buscarComboPorSlug(combos, slug) {
  if (!slug) return null;
  const buscado = String(slug).toLowerCase();
  return combos.find((c) => (c.slugs ?? [c.id]).includes(buscado) || c.id === buscado) ?? null;
}

/** Ahorro de un combo: `porSeparado - precio` (no se guarda aparte). */
export function ahorroDeCombo(combo) {
  return Math.max(0, combo.porSeparado - combo.precio);
}

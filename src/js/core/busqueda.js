// Búsqueda de perfumes compartida (M05): la usan el desplegable del header y el catálogo (`?q=`).
// Funciones puras, sin DOM. Ignora mayúsculas, tildes y diéresis ("olympea" encuentra "Olympéa").

export const MINIMO_CARACTERES = 2;

/** Minúsculas y sin tildes ni diéresis (NFD). */
export function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

function textosDeNotas(perfume) {
  const { salida, corazon, fondo } = perfume.notas ?? {};
  return [...(perfume.notasTags ?? []), salida, corazon, fondo, perfume.notasUnica].filter(Boolean);
}

/**
 * Nivel de coincidencia de un perfume con la consulta (menor es mejor), o `null` si no coincide:
 * 0 = al inicio del nombre (o de lo que va después de la casa), 1 = dentro del nombre,
 * 2 = en la casa, 3 = en las notas.
 */
export function nivelDeCoincidencia(perfume, consulta) {
  const q = normalizarTexto(consulta);
  if (!q) return 0;
  const nombre = normalizarTexto(perfume.nombre);
  const casa = normalizarTexto(perfume.casa);
  const sinCasa = casa && nombre.startsWith(casa) ? nombre.slice(casa.length).trim() : nombre;
  if (nombre.startsWith(q) || sinCasa.startsWith(q)) return 0;
  if (nombre.includes(q)) return 1;
  if (casa.includes(q)) return 2;
  if (textosDeNotas(perfume).some((nota) => normalizarTexto(nota).includes(q))) return 3;
  return null;
}

/** ¿Coincide el perfume con el texto? (nombre, casa o notas). Texto vacío: coincide. */
export function coincide(perfume, texto) {
  return nivelDeCoincidencia(perfume, texto) !== null;
}

/** Perfumes que coinciden, ordenados por nivel de coincidencia y, a igualdad, por `orden`. */
export function buscarPerfumes(perfumes, texto) {
  return perfumes
    .map((perfume) => ({ perfume, nivel: nivelDeCoincidencia(perfume, texto) }))
    .filter((x) => x.nivel !== null)
    .sort((a, b) => a.nivel - b.nivel || (a.perfume.orden ?? 0) - (b.perfume.orden ?? 0))
    .map((x) => x.perfume);
}

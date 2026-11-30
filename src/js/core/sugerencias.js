// Sugerencias aleatorias (M05 y M06): perfumes "para ti" que cambian en cada visita o apertura.
// Nunca se presentan como más vendidos ni populares. Sin DOM.

/** Copia mezclada con Fisher–Yates. `aleatorio` permite probarla con valores fijos. */
export function mezclar(lista, aleatorio = Math.random) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Elige `cantidad` perfumes al azar. Primero salen los que cumplen `preferir`; si no alcanzan se
 * completa con el resto. Nunca repite un perfume ni incluye los ids de `excluir`.
 */
export function sugerirAleatorios({ perfumes, cantidad, excluir = [], preferir = () => false, aleatorio = Math.random }) {
  const fuera = new Set(excluir);
  const candidatos = perfumes.filter((p) => !fuera.has(p.id));
  const preferidos = mezclar(candidatos.filter((p) => preferir(p)), aleatorio);
  const resto = mezclar(candidatos.filter((p) => !preferir(p)), aleatorio);
  return [...preferidos, ...resto].slice(0, cantidad);
}

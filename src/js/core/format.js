// Formato de dinero y porcentajes (00-constitucion.md §4). Funciones puras, sin DOM.

const FORMATEADOR_MILES = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** $25.000 — enteros en pesos colombianos, sin decimales. */
export function formatearPesos(valor) {
  return `$${FORMATEADOR_MILES.format(Math.round(valor))}`;
}

/** 13,3% — un decimal con coma. */
export function formatearPorcentaje(valor, decimales = 1) {
  const texto = valor.toLocaleString('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
  return `${texto}%`;
}

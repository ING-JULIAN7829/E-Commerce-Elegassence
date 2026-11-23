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

/** CG-08: aviso de descuento con los mínimos de `config.zonas` (nunca escritos a mano). */
export function textoAvisoDescuento(config) {
  const bogota = formatearPesos(config.zonas.bogota.minimoDescuentoYEnvioGratis);
  const nacional = formatearPesos(config.zonas.nacional.minimoDescuentoYEnvioGratis);
  return `Precio con descuento en compras desde ${bogota} en Bogotá o ${nacional} en otras ciudades.`;
}

/** Palabra obligatoria junto al nombre de cada perfume: son fragancias inspiradas (00-constitucion.md §5). */
export const PREFIJO_INSPIRACION = 'Inspirado en';

export function nombreInspirado(nombre) {
  return `${PREFIJO_INSPIRACION} ${nombre}`;
}

/** Imagen que se usa cuando un perfume aún no tiene fotos (src/img/perfumes/default.svg). */
export const IMAGEN_PERFUME_DEFECTO = 'img/perfumes/default.svg';

/** Fotos de un perfume (rutas relativas a la raíz del sitio); si no tiene, solo la imagen por defecto. */
export function imagenesDePerfume(perfume) {
  return Array.isArray(perfume.imagenes) && perfume.imagenes.length > 0 ? perfume.imagenes : [IMAGEN_PERFUME_DEFECTO];
}

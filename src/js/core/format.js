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

/**
 * Fotos que se usan cuando un perfume aún no tiene las suyas: salen de la carpeta de imágenes
 * (por defecto las fotos de los envases, empezando por Ébano). Se cambian en
 * `config.imagenesPerfumeDefecto` (rutas relativas a la raíz del sitio, sin editar código).
 */
export const IMAGENES_PERFUME_DEFECTO = ['img/envases/envase-50-ebano.webp'];

/** Fotos de un perfume (rutas relativas a la raíz del sitio); sin fotos propias, las de por defecto. */
export function imagenesDePerfume(perfume, config) {
  if (Array.isArray(perfume.imagenes) && perfume.imagenes.length > 0) return perfume.imagenes;
  const porDefecto = config?.imagenesPerfumeDefecto;
  return Array.isArray(porDefecto) && porDefecto.length > 0 ? porDefecto : IMAGENES_PERFUME_DEFECTO;
}

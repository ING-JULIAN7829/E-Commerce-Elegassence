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
  const bogota = formatearPesos(config.zonas.bogota.minimoDescuento);
  const nacional = formatearPesos(config.zonas.nacional.minimoDescuento);
  return `Precio con descuento en compras desde ${bogota} en Bogotá o ${nacional} en otras ciudades.`;
}

/** Línea "Envío" del resumen y del mensaje de WhatsApp, según `resultado.envio` y `resultado.costoEnvio`. */
export function textoEnvio(envio, costoEnvio) {
  if (envio === 'gratis') return 'Gratis';
  if (envio === 'estimado') return `${formatearPesos(costoEnvio)} (aprox.)`;
  return 'Se confirma por WhatsApp';
}

/**
 * Avisos de avance del carrito y del checkout (RN-05): cuánto falta para el envío gratis y, si aplica,
 * para el precio con descuento. `resultado` es el de `calcularCarrito`. Devuelve una lista de textos.
 */
export function avisosDeAvance(resultado) {
  const avisos = [];
  const mismoMinimo = resultado.minimoDescuento === resultado.minimoEnvioGratis;
  const ahorro = formatearPesos(resultado.ahorroPotencial);
  if (resultado.faltaParaEnvioGratis > 0) {
    const sufijo = !resultado.descuentoActivo && mismoMinimo ? ` y el precio con descuento (ahorras ${ahorro})` : '';
    avisos.push(`Te faltan ${formatearPesos(resultado.faltaParaEnvioGratis)} para envío gratis${sufijo}.`);
  }
  if (!resultado.descuentoActivo && !mismoMinimo) {
    avisos.push(`Te faltan ${formatearPesos(resultado.faltaParaDescuento)} para el precio con descuento (ahorras ${ahorro}).`);
  }
  return avisos;
}

/** Etiqueta de la línea del total: "Total", "Total estimado" o "Total sin envío". */
export function etiquetaTotal(envio) {
  if (envio === 'gratis') return 'Total';
  return envio === 'estimado' ? 'Total estimado' : 'Total sin envío';
}

/**
 * Reemplaza en un texto los marcadores de envío con los valores de `config.zonas`, para que ningún monto
 * quede escrito a mano: {minimoEnvioGratisBogota}, {minimoEnvioGratisNacional}, {minimoDescuentoNacional}
 * y {costoEnvioNacional}.
 */
export function aplicarMarcadoresEnvio(texto, config) {
  const { bogota, nacional } = config.zonas;
  return texto
    .replaceAll('{minimoEnvioGratisBogota}', formatearPesos(bogota.minimoEnvioGratis))
    .replaceAll('{minimoEnvioGratisNacional}', formatearPesos(nacional.minimoEnvioGratis))
    .replaceAll('{minimoDescuentoNacional}', formatearPesos(nacional.minimoDescuento))
    .replaceAll('{costoEnvioNacional}', formatearPesos(nacional.costoEnvio));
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

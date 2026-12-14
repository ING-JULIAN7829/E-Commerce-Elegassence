// Todo precio del carrito se calcula aquí (00-constitucion.md, regla de oro #1; RN-04, RN-08).
// Funciones puras, sin DOM: reciben los datos de referencia (perfumes/combos/envases/config)
// y devuelven números listos para pintar; nunca leen `fetch` ni `localStorage` por su cuenta.
import { nombreInspirado } from './format.js';
import { nombreCombo } from './combos.js';

/**
 * Envase de cada espacio de un combo (RN-07b). `envasesElegidos` es un arreglo de ids, uno por
 * espacio y en el mismo orden que `combo.espacios`; si falta o no corresponde al tamaño del
 * espacio, se usa el envase incluido de ese tamaño. Función pura.
 * @returns {Array<{id: string, nombre: string, tamanoMl: number, sobrecosto: number, incluido: boolean}>}
 */
export function resolverEnvasesCombo(combo, envasesElegidos, envases) {
  return combo.espacios.map((tamano, i) => {
    const disponibles = envases[String(tamano)] ?? [];
    const elegido = disponibles.find((e) => e.id === envasesElegidos?.[i]);
    const envase = elegido ?? disponibles.find((e) => e.incluido) ?? disponibles[0];
    return {
      id: envase?.id ?? '',
      nombre: envase?.nombre ?? '',
      tamanoMl: tamano,
      sobrecosto: envase?.sobrecosto ?? 0,
      incluido: envase?.incluido ?? true,
      conOpciones: disponibles.length > 1,
      imagen: envase?.imagen ?? null,
      ancho: envase?.ancho,
      alto: envase?.alto,
    };
  });
}

/** Suma de sobrecostos de los envases elegidos de un combo (nunca lleva descuento). */
export function calcularSobrecostoCombo(combo, envasesElegidos, envases) {
  return resolverEnvasesCombo(combo, envasesElegidos, envases).reduce((suma, e) => suma + e.sobrecosto, 0);
}

/**
 * Calcula el carrito completo (RN-04, RN-05): productos, envío y total. Es la única función que decide
 * precios y envío: la usan el carrito, el checkout, el mensaje de WhatsApp y el payload.
 * `base` (en el resultado: `referencia`) = sueltos a precio con descuento + combos a precio fijo (con
 * sobrecostos de envase); contra ella se comparan, con `>=`, el mínimo del precio con descuento y el del
 * envío gratis. El envío nunca cuenta para esos mínimos.
 * Envío: `'gratis'`, `'estimado'` (zona con `costoEnvio`, se suma al total) o `'por_confirmar'` (zona sin
 * costo fijo; no se suma). El total del navegador es solo informativo: n8n lo recalcula.
 * @param {Array} items Líneas del carrito (forma de core/cart.js): perfume
 *   `{ key, tipo:'perfume', perfumeId, tamano, envaseId, cantidad }` o combo
 *   `{ key, tipo:'combo', comboId, fragancias, envases?, cantidad }` (`envases`: un id por espacio).
 * @param {'bogota'|'nacional'} zona
 * @param {{perfumes: any[], combos: any[], envases: Record<string, any[]>, config: any}} datos
 */
export function calcularCarrito(items, zona, datos) {
  const { perfumes, combos, envases, config } = datos;
  const perfumesPorId = new Map(perfumes.map((p) => [p.id, p]));
  const combosPorId = new Map(combos.map((c) => [c.id, c]));
  const zonaConfig = config.zonas[zona] ?? {};
  const minimoDescuento = zonaConfig.minimoDescuento ?? 0;
  const minimoEnvioGratis = zonaConfig.minimoEnvioGratis ?? 0;
  const costoEnvioZona = zonaConfig.costoEnvio ?? null;

  // Paso 1: referencia, siempre a precio con descuento (RN-04), para decidir el umbral.
  let referencia = 0;
  const preparadas = items.map((item) => {
    if (item.tipo === 'perfume') {
      const envase = (envases[String(item.tamano)] ?? []).find((e) => e.id === item.envaseId);
      const sobrecosto = envase?.sobrecosto ?? 0;
      const precios = config.precios[String(item.tamano)];
      referencia += (precios.descuento + sobrecosto) * item.cantidad;
      return { item, envase, precios, sobrecosto };
    }
    const combo = combosPorId.get(item.comboId);
    const envasesCombo = resolverEnvasesCombo(combo, item.envases, envases);
    const sobrecostoCombo = envasesCombo.reduce((suma, e) => suma + e.sobrecosto, 0);
    referencia += (combo.precio + sobrecostoCombo) * item.cantidad;
    return { item, combo, envasesCombo, sobrecosto: sobrecostoCombo };
  });

  const descuentoActivo = referencia >= minimoDescuento;
  const envioGratis = referencia >= minimoEnvioGratis;

  let deltaSueltos = 0;
  const lineas = preparadas.map(({ item, envase, precios, sobrecosto, combo, envasesCombo }) => {
    if (item.tipo === 'perfume') {
      const perfume = perfumesPorId.get(item.perfumeId);
      const precioAplicado = descuentoActivo ? 'descuento' : 'regular';
      const precioUnitario = descuentoActivo ? precios.descuento : precios.regular;
      const tachadoUnitario = descuentoActivo ? precios.regular : null;
      const totalLinea = (precioUnitario + sobrecosto) * item.cantidad;
      deltaSueltos += (precios.regular - precios.descuento) * item.cantidad;
      return {
        key: item.key,
        tipo: 'perfume',
        perfumeId: item.perfumeId,
        nombre: nombreInspirado(perfume?.nombre ?? item.perfumeId),
        detalle: `${item.tamano} ml · Envase ${envase?.nombre ?? ''}`.trim(),
        tamano: item.tamano,
        envase: envase ? { id: envase.id, nombre: envase.nombre, imagen: envase.imagen ?? null, ancho: envase.ancho, alto: envase.alto, sobrecosto: envase.sobrecosto ?? 0 } : null,
        cantidad: item.cantidad,
        precioUnitario,
        sobrecosto,
        totalLinea,
        precioAplicado,
        tachadoUnitario,
      };
    }
    // M08/M09: el envase se elige dentro del armador (el incluido va preseleccionado), así que toda
    // línea de combo ya trae su envase; si faltara alguno se usa el incluido de su tamaño.
    const fragancias = item.fragancias.map((id, i) => ({
      perfumeId: id,
      nombre: perfumesPorId.get(id)?.nombre ?? id,
      tamano: combo.espacios[i],
      envaseId: envasesCombo[i]?.id ?? '',
      envaseNombre: envasesCombo[i]?.nombre ?? '',
      envaseImagen: envasesCombo[i]?.imagen ?? null,
      envaseAncho: envasesCombo[i]?.ancho,
      envaseAlto: envasesCombo[i]?.alto,
      sobrecosto: envasesCombo[i]?.sobrecosto ?? 0,
    }));
    return {
      key: item.key,
      tipo: 'combo',
      comboId: combo.id,
      nombre: nombreCombo(combo),
      detalle: fragancias.map((f) => `${f.nombre} (${f.envaseNombre})`).join(', '),
      fragancias,
      cantidad: item.cantidad,
      precioUnitario: combo.precio,
      sobrecosto,
      totalLinea: (combo.precio + sobrecosto) * item.cantidad,
      precioAplicado: 'fijo',
      tachadoUnitario: null,
      envases: envasesCombo,
    };
  });

  const subtotal = lineas.reduce((suma, linea) => suma + linea.totalLinea, 0);
  const ahorro = descuentoActivo ? deltaSueltos : 0;
  const ahorroPotencial = descuentoActivo ? 0 : deltaSueltos;
  const faltaParaDescuento = Math.max(0, minimoDescuento - referencia);
  const faltaParaEnvioGratis = Math.max(0, minimoEnvioGratis - referencia);
  const envio = envioGratis ? 'gratis' : costoEnvioZona === null ? 'por_confirmar' : 'estimado';
  const costoEnvio = envio === 'gratis' ? 0 : envio === 'estimado' ? costoEnvioZona : null;
  const total = subtotal + (costoEnvio ?? 0);

  return {
    zona,
    minimoDescuento,
    minimoEnvioGratis,
    referencia,
    descuentoActivo,
    lineas,
    subtotal,
    ahorro,
    ahorroPotencial,
    faltaParaDescuento,
    faltaParaEnvioGratis,
    envio,
    costoEnvio,
    total,
  };
}

/**
 * "Por separado" y "ahorras" de un combo (M11). "Por separado" sale de `combos.json` (`porSeparado`) y es la
 * suma de los precios REGULARES (los tachados, p. ej. $35.000 y no $25.000) de sus espacios; el build lo valida
 * contra `config.precios`. El precio del combo es fijo y el ahorro es `porSeparado - precio` (no se guarda
 * aparte). `sumaRegular` se recalcula desde la configuración de precios.
 * @param {{espacios: number[], precio: number, porSeparado: number}} combo
 * @param {{precios: Record<string, {descuento: number, regular: number}>}} config
 */
export function calcularAhorroCombo(combo, config) {
  const porSeparado = combo.porSeparado;
  const sumaRegular = combo.espacios.reduce((suma, tamano) => suma + config.precios[String(tamano)].regular, 0);
  const ahorro = porSeparado - combo.precio;
  const porcentaje = porSeparado > 0 ? (ahorro / porSeparado) * 100 : 0;
  return { porSeparado, ahorro, porcentaje, sumaRegular };
}

/**
 * Mayor ahorro porcentual entre los combos, redondeado hacia abajo (para "ahorra hasta N%": nunca
 * promete más de lo real). Se calcula con `calcularAhorroCombo`, no se escribe a mano.
 */
export function calcularAhorroMaximoCombos(combos, config) {
  return Math.floor(Math.max(0, ...combos.map((combo) => calcularAhorroCombo(combo, config).porcentaje)));
}

// Grupos de espacios por tamaño, ordenados por cantidad descendente y tamaño ascendente
// en empate (así "2×50+1×30" sale en ese orden y "30+50+100" sale ascendente). Se usa
// para la insignia (CB-02) y la descripción corta (IN-03).
function agruparEspacios(espacios) {
  const conteos = new Map();
  for (const tamano of espacios) conteos.set(tamano, (conteos.get(tamano) ?? 0) + 1);
  return [...conteos.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}

/**
 * Categoría e insignia de un combo (CB-01, CB-02): "30"|"50"|"100" si todos los espacios
 * son iguales, o "mezcla" si no. La insignia se deriva de `espacios`, nunca a mano.
 */
export function obtenerComposicionCombo(combo) {
  const tamanosUnicos = [...new Set(combo.espacios)];
  const categoria = tamanosUnicos.length === 1 ? String(tamanosUnicos[0]) : 'mezcla';
  const grupos = agruparEspacios(combo.espacios);
  // Las cantidades solo se muestran si al menos un tamaño se repite ("2 × 50 + 1 × 30 ml");
  // si todos los espacios son distintos entre sí se omiten ("30 + 50 + 100 ml").
  const mostrarCantidad = grupos.some(([, cantidad]) => cantidad > 1);
  const etiqueta =
    grupos.map(([tamano, cantidad]) => (mostrarCantidad ? `${cantidad} × ${tamano}` : `${tamano}`)).join(' + ') + ' ml';
  return { categoria, etiqueta };
}

const NUMERO_EN_LETRAS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];

/** Descripción corta de un combo (IN-03), generada a partir de `espacios`. */
export function generarDescripcionCombo(combo) {
  const { categoria } = obtenerComposicionCombo(combo);
  if (categoria !== 'mezcla') {
    return `${combo.espacios.length} fragancias distintas de ${categoria} ml.`;
  }
  const grupos = agruparEspacios(combo.espacios);
  if (grupos.every(([, cantidad]) => cantidad === 1)) {
    return 'Una fragancia de cada tamaño, todas distintas.';
  }
  const partes = grupos.map(([tamano, cantidad]) => `${NUMERO_EN_LETRAS[cantidad]} de ${tamano} ml`);
  const texto = `${partes.join(' y ')}, todas distintas.`;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Valida la selección de fragancias de un combo (CB-04): primero fragancias faltantes,
 * luego repetidas. `seleccion` es un arreglo de ids (o null/undefined si está vacío).
 */
export function validarSeleccionCombo(seleccion) {
  const indicesFaltantes = seleccion.reduce((acc, id, i) => (id ? acc : [...acc, i]), []);
  if (indicesFaltantes.length > 0) {
    return { valido: false, tipo: 'faltantes', indices: indicesFaltantes };
  }
  const primeraAparicion = new Map();
  const indicesRepetidos = new Set();
  seleccion.forEach((id, i) => {
    if (primeraAparicion.has(id)) {
      indicesRepetidos.add(primeraAparicion.get(id));
      indicesRepetidos.add(i);
    } else {
      primeraAparicion.set(id, i);
    }
  });
  if (indicesRepetidos.size > 0) {
    return { valido: false, tipo: 'repetidas', indices: [...indicesRepetidos].sort((a, b) => a - b) };
  }
  return { valido: true };
}


/**
 * Validación de una línea de combo (M08), la misma en la interfaz, al agregar al carrito y al cargar el
 * carrito o el checkout: completa (una fragancia por espacio), sin repetidas, con perfumes que existen y están
 * disponibles y, si trae envases, uno por espacio y del tamaño de ese espacio.
 * @param {{comboId: string, fragancias: Array<string|null>, envases?: string[]}} linea
 * @param {{combos?: any[], perfumes?: any[], envases?: Record<string, any[]>}} [datos] Sin `combos`, solo se
 *   revisan las reglas que no necesitan datos (faltantes y repetidas).
 * @returns {{valido: true} | {valido: false, motivo: 'combo-inexistente'|'incompleto'|'repetidas'|'perfume-invalido'|'envase-invalido'}}
 */
export function validarLineaCombo(linea, datos = {}) {
  const fragancias = linea.fragancias ?? [];
  const combo = datos.combos?.find((c) => c.id === linea.comboId);
  if (datos.combos && !combo) return { valido: false, motivo: 'combo-inexistente' };
  if (combo && fragancias.length !== combo.espacios.length) return { valido: false, motivo: 'incompleto' };
  const seleccion = validarSeleccionCombo(fragancias);
  if (!seleccion.valido) return { valido: false, motivo: seleccion.tipo === 'faltantes' ? 'incompleto' : 'repetidas' };
  if (datos.perfumes) {
    const disponibles = new Set(datos.perfumes.filter((p) => p.disponible !== false).map((p) => p.id));
    if (!fragancias.every((id) => disponibles.has(id))) return { valido: false, motivo: 'perfume-invalido' };
  }
  const envasesElegidos = linea.envases ?? [];
  if (envasesElegidos.length > 0) {
    if (combo && envasesElegidos.length !== combo.espacios.length) return { valido: false, motivo: 'envase-invalido' };
    if (combo && datos.envases) {
      const coincidenConElTamano = combo.espacios.every((tamano, i) => (datos.envases[String(tamano)] ?? []).some((e) => e.id === envasesElegidos[i]));
      if (!coincidenConElTamano) return { valido: false, motivo: 'envase-invalido' };
    }
  }
  return { valido: true };
}

/** Envase incluido de cada espacio de un combo (el que va preseleccionado en el armador y en carritos viejos). */
export function envasesIncluidosCombo(combo, envases) {
  return combo.espacios.map((tamano) => {
    const disponibles = envases[String(tamano)] ?? [];
    return (disponibles.find((e) => e.incluido) ?? disponibles[0])?.id ?? '';
  });
}

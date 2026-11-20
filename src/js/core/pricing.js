// Todo precio del carrito se calcula aquí (00-constitucion.md, regla de oro #1; RN-04, RN-08).
// Funciones puras, sin DOM: reciben los datos de referencia (perfumes/combos/envases/config)
// y devuelven números listos para pintar; nunca leen `fetch` ni `localStorage` por su cuenta.

/**
 * Calcula el carrito completo (RN-04, opción B).
 * @param {Array} items Líneas del carrito (forma de core/cart.js): perfume
 *   `{ key, tipo:'perfume', perfumeId, tamano, envaseId, cantidad }` o combo
 *   `{ key, tipo:'combo', comboId, fragancias, cantidad }`.
 * @param {'bogota'|'nacional'} zona
 * @param {{perfumes: any[], combos: any[], envases: Record<string, any[]>, config: any}} datos
 */
export function calcularCarrito(items, zona, datos) {
  const { perfumes, combos, envases, config } = datos;
  const perfumesPorId = new Map(perfumes.map((p) => [p.id, p]));
  const combosPorId = new Map(combos.map((c) => [c.id, c]));
  const minimo = config.zonas[zona]?.minimoDescuentoYEnvioGratis ?? 0;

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
    referencia += combo.precio * item.cantidad;
    return { item, combo };
  });

  const descuentoActivo = referencia >= minimo;

  let deltaSueltos = 0;
  const lineas = preparadas.map(({ item, envase, precios, sobrecosto, combo }) => {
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
        nombre: perfume?.nombre ?? item.perfumeId,
        detalle: `${item.tamano} ml · ${envase?.nombre ?? ''}`.trim(),
        cantidad: item.cantidad,
        precioUnitario,
        sobrecosto,
        totalLinea,
        precioAplicado,
        tachadoUnitario,
      };
    }
    const nombresFragancias = item.fragancias.map((id) => perfumesPorId.get(id)?.nombre ?? id);
    return {
      key: item.key,
      tipo: 'combo',
      nombre: combo.nombre,
      detalle: nombresFragancias.join(', '),
      cantidad: item.cantidad,
      precioUnitario: combo.precio,
      sobrecosto: 0,
      totalLinea: combo.precio * item.cantidad,
      precioAplicado: 'fijo',
      tachadoUnitario: null,
    };
  });

  const subtotal = lineas.reduce((suma, linea) => suma + linea.totalLinea, 0);
  const ahorro = descuentoActivo ? deltaSueltos : 0;
  const ahorroPotencial = descuentoActivo ? 0 : deltaSueltos;
  const faltaParaMinimo = descuentoActivo ? 0 : Math.max(0, minimo - referencia);
  const envio = descuentoActivo ? 'gratis' : 'por_confirmar';
  const total = subtotal;

  return {
    zona,
    minimo,
    referencia,
    descuentoActivo,
    lineas,
    subtotal,
    ahorro,
    ahorroPotencial,
    faltaParaMinimo,
    envio,
    total,
  };
}

/**
 * "Por separado" y "ahorras" de un combo (RN-08): siempre a precio con descuento por espacio.
 * @param {{espacios: number[], precio: number}} combo
 * @param {{precios: Record<string, {descuento: number}>}} config
 */
export function calcularAhorroCombo(combo, config) {
  const porSeparado = combo.espacios.reduce((suma, tamano) => suma + config.precios[String(tamano)].descuento, 0);
  const ahorro = porSeparado - combo.precio;
  const porcentaje = porSeparado > 0 ? (ahorro / porSeparado) * 100 : 0;
  return { porSeparado, ahorro, porcentaje };
}

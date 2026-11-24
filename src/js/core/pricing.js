// Todo precio del carrito se calcula aquí (00-constitucion.md, regla de oro #1; RN-04, RN-08).
// Funciones puras, sin DOM: reciben los datos de referencia (perfumes/combos/envases/config)
// y devuelven números listos para pintar; nunca leen `fetch` ni `localStorage` por su cuenta.
import { nombreInspirado } from './format.js';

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
    };
  });
}

/**
 * Espacios de un combo a los que aún les falta elegir envase (RN-07b): TODOS los que no traen un
 * id válido de su tamaño, incluso los de 30 ml (un solo envase posible): el cliente debe elegirlo
 * de forma explícita. Devuelve los índices de espacio; vacío = combo completo.
 */
export function envasesPendientesCombo(combo, envasesElegidos, envases) {
  const pendientes = [];
  combo.espacios.forEach((tamano, i) => {
    const disponibles = envases[String(tamano)] ?? [];
    if (disponibles.length === 0) return;
    if (!disponibles.some((e) => e.id === envasesElegidos?.[i])) pendientes.push(i);
  });
  return pendientes;
}

/** Suma de sobrecostos de los envases elegidos de un combo (nunca lleva descuento). */
export function calcularSobrecostoCombo(combo, envasesElegidos, envases) {
  return resolverEnvasesCombo(combo, envasesElegidos, envases).reduce((suma, e) => suma + e.sobrecosto, 0);
}

/**
 * Calcula el carrito completo (RN-04, opción B).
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
    const envasesCombo = resolverEnvasesCombo(combo, item.envases, envases);
    const sobrecostoCombo = envasesCombo.reduce((suma, e) => suma + e.sobrecosto, 0);
    referencia += (combo.precio + sobrecostoCombo) * item.cantidad;
    return { item, combo, envasesCombo, sobrecosto: sobrecostoCombo };
  });

  const descuentoActivo = referencia >= minimo;

  let deltaSueltos = 0;
  const combosIncompletos = []; // claves de líneas de combo a las que aún les faltan envases (RN-07b)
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
        nombre: nombreInspirado(perfume?.nombre ?? item.perfumeId),
        detalle: `${item.tamano} ml · ${envase?.nombre ?? ''}`.trim(),
        cantidad: item.cantidad,
        precioUnitario,
        sobrecosto,
        totalLinea,
        precioAplicado,
        tachadoUnitario,
      };
    }
    // El envase se nombra solo donde el cliente ya lo eligió.
    const pendientes = envasesPendientesCombo(combo, item.envases, envases);
    const nombresFragancias = item.fragancias.map((id, i) => {
      const nombre = perfumesPorId.get(id)?.nombre ?? id;
      const elegido = envasesCombo[i]?.nombre && !pendientes.includes(i);
      return elegido ? `${nombre} (${envasesCombo[i].nombre})` : nombre;
    });
    if (pendientes.length > 0) combosIncompletos.push(item.key);
    return {
      key: item.key,
      tipo: 'combo',
      nombre: combo.nombre,
      detalle: nombresFragancias.join(', '),
      incompleto: pendientes.length > 0,
      pendientes: pendientes.length,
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
  const faltaParaMinimo = descuentoActivo ? 0 : Math.max(0, minimo - referencia);
  const envio = descuentoActivo ? 'gratis' : 'por_confirmar';
  const total = subtotal;

  return {
    zona,
    minimo,
    referencia,
    descuentoActivo,
    lineas,
    combosIncompletos,
    subtotal,
    ahorro,
    ahorroPotencial,
    faltaParaMinimo,
    envio,
    total,
  };
}

/**
 * "Por separado" y "ahorras" de un combo (RN-08). "Por separado" es la suma de los precios SIN
 * descuento (los regulares, los mismos que aparecen tachados en cada perfume) de cada espacio; el
 * precio final del combo es fijo. `sumaConDescuento` (los mismos espacios a precio con descuento)
 * no se muestra: solo sirve para validar que el combo siga siendo más barato que comprar así.
 * @param {{espacios: number[], precio: number}} combo
 * @param {{precios: Record<string, {descuento: number, regular: number}>}} config
 */
export function calcularAhorroCombo(combo, config) {
  const porSeparado = combo.espacios.reduce((suma, tamano) => suma + config.precios[String(tamano)].regular, 0);
  const sumaConDescuento = combo.espacios.reduce((suma, tamano) => suma + config.precios[String(tamano)].descuento, 0);
  const ahorro = porSeparado - combo.precio;
  const porcentaje = porSeparado > 0 ? (ahorro / porSeparado) * 100 : 0;
  return { porSeparado, ahorro, porcentaje, sumaConDescuento };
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

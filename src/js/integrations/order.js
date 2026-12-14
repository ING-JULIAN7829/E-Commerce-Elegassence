// IT-02, IT-03, RN-11: construcción del pedido. Funciones puras, sin DOM; el llamador
// (pages/checkout.js) junta `estado` con lo que lee del formulario, el carrito y tracking.js.
import { calcularCarrito } from '../core/pricing.js';

/** Métodos de pago anticipado (el pago siempre se hace antes del envío). Cualquier otro valor se rechaza. */
export const METODOS_PAGO = ['nequi', 'transferencia', 'daviplata'];

/** Error de `construirPedido` cuando el método de pago no está en la lista permitida. */
export class PagoInvalidoError extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'PagoInvalidoError';
  }
}

const ALFABETO_PEDIDO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DESPLAZAMIENTO_BOGOTA_MS = 5 * 60 * 60 * 1000; // Colombia: UTC-5 todo el año, sin horario de verano.

function pad2(n) {
  return String(n).padStart(2, '0');
}

function partesBogota(fecha) {
  const desplazada = new Date(fecha.getTime() - DESPLAZAMIENTO_BOGOTA_MS);
  return {
    anio: desplazada.getUTCFullYear(),
    mes: desplazada.getUTCMonth() + 1,
    dia: desplazada.getUTCDate(),
    horas: desplazada.getUTCHours(),
    minutos: desplazada.getUTCMinutes(),
    segundos: desplazada.getUTCSeconds(),
  };
}

/** Fecha/hora actual en zona horaria de Bogotá, como ISO 8601 con offset `-05:00`. */
export function fechaISOBogota(fecha = new Date()) {
  const p = partesBogota(fecha);
  return `${p.anio}-${pad2(p.mes)}-${pad2(p.dia)}T${pad2(p.horas)}:${pad2(p.minutos)}:${pad2(p.segundos)}-05:00`;
}

/** `EG-AAMMDD-XXXX` (RN-11); `aleatorio` es inyectable para pruebas deterministas. */
export function generarPedidoId(fecha = new Date(), aleatorio = Math.random) {
  const p = partesBogota(fecha);
  const fechaCorta = `${pad2(p.anio % 100)}${pad2(p.mes)}${pad2(p.dia)}`;
  let sufijo = '';
  for (let i = 0; i < 4; i += 1) {
    sufijo += ALFABETO_PEDIDO[Math.floor(aleatorio() * ALFABETO_PEDIDO.length)];
  }
  return `EG-${fechaCorta}-${sufijo}`;
}

/**
 * Normaliza un celular colombiano (CK-02, CK-04): acepta espacios, guiones y prefijo
 * +57/57; válido si quedan 10 dígitos que empiecen por 3.
 */
export function normalizarCelular(valorCrudo) {
  const soloDigitos = String(valorCrudo ?? '').replace(/\D/g, '');
  const digitos = soloDigitos.length === 12 && soloDigitos.startsWith('57') ? soloDigitos.slice(2) : soloDigitos;
  const valido = /^3\d{9}$/.test(digitos);
  return { digitos, valido, e164: valido ? `+57${digitos}` : null };
}

function construirItem(linea, calculada, perfumesPorId, envasesPorId, combosPorId) {
  if (linea.tipo === 'perfume') {
    const envase = envasesPorId.get(linea.envaseId);
    return {
      tipo: 'perfume',
      perfumeId: linea.perfumeId,
      nombre: calculada.nombre,
      tamanoMl: linea.tamano,
      envaseId: linea.envaseId,
      envaseNombre: envase?.nombre ?? '',
      cantidad: linea.cantidad,
      precioUnitario: calculada.precioUnitario,
      sobrecosto: calculada.sobrecosto,
      totalLinea: calculada.totalLinea,
      precioAplicado: calculada.precioAplicado,
    };
  }
  const combo = combosPorId.get(linea.comboId);
  return {
    tipo: 'combo',
    comboId: linea.comboId, // estable (p. ej. "trio-esencia"): Sheets agrupa por este valor
    comboNombre: calculada.nombre, // el nombre que vio la clienta (cambia con la temporada)
    nombre: calculada.nombre,
    cantidad: linea.cantidad,
    fragancias: linea.fragancias.map((perfumeId, indice) => ({
      perfumeId,
      nombre: perfumesPorId.get(perfumeId)?.nombre ?? perfumeId,
      tamanoMl: combo?.espacios?.[indice] ?? null,
      envaseId: calculada.envases?.[indice]?.id ?? '',
      envaseNombre: calculada.envases?.[indice]?.nombre ?? '',
      sobrecosto: calculada.envases?.[indice]?.sobrecosto ?? 0,
    })),
    precioUnitario: calculada.precioUnitario,
    sobrecosto: calculada.sobrecosto,
    totalLinea: calculada.totalLinea,
    precioAplicado: calculada.precioAplicado,
  };
}

/**
 * Arma el pedido (IT-03) a partir del estado del checkout y los datos de referencia.
 * Todo se recalcula con `calcularCarrito`: nunca se confía en precios guardados.
 *
 * @param {{
 *   carrito: {lineas: any[]}, zona: 'bogota'|'nacional',
 *   cliente: {nombre: string, celular: string}, celularE164: string,
 *   envio: {ciudad: string, direccion: string},
 *   pago: {metodo: string},
 *   consentimiento: {datos: boolean},
 *   origen: {url: string, referrer: string, fbp: string, fbc: string, utm: object},
 * }} estado
 * @param {{perfumes: any[], combos: any[], envases: Record<string, any[]>, config: any}} datos
 * @param {{pedidoId?: string, fecha?: Date}} [opciones]
 */
export function construirPedido(estado, datos, opciones = {}) {
  // Validación de respaldo: solo métodos anticipados, aunque se haya manipulado el formulario.
  if (!METODOS_PAGO.includes(estado.pago?.metodo)) {
    throw new PagoInvalidoError('Elige un método de pago válido.');
  }
  const fecha = opciones.fecha ?? new Date();
  const pedidoId = opciones.pedidoId ?? generarPedidoId(fecha);
  const resultado = calcularCarrito(estado.carrito.lineas, estado.zona, datos);

  const perfumesPorId = new Map(datos.perfumes.map((p) => [p.id, p]));
  const envasesPorId = new Map(Object.values(datos.envases).flat().map((e) => [e.id, e]));
  const combosPorId = new Map(datos.combos.map((c) => [c.id, c]));

  const items = estado.carrito.lineas.map((linea, i) =>
    construirItem(linea, resultado.lineas[i], perfumesPorId, envasesPorId, combosPorId)
  );

  const creadoEn = fechaISOBogota(fecha);

  return {
    version: 1,
    pedidoId,
    creadoEn,
    origen: estado.origen,
    cliente: { nombre: estado.cliente.nombre, celular: estado.cliente.celular, celularE164: estado.celularE164 },
    envio: {
      zona: estado.zona,
      ciudad: estado.envio.ciudad,
      direccion: estado.envio.direccion,
      costo: resultado.envio, // 'gratis' | 'estimado' | 'por_confirmar'
      valor: resultado.costoEnvio, // pesos (0 si es gratis) o null si se confirma por WhatsApp
    },
    pago: { metodo: estado.pago.metodo },
    metodoPago: estado.pago.metodo, // igual a pago.metodo: "nequi" | "transferencia" | "daviplata"
    items,
    totales: {
      subtotal: resultado.subtotal, // productos
      envio: resultado.costoEnvio,
      descuentoActivo: resultado.descuentoActivo,
      ahorro: resultado.ahorro,
      total: resultado.total,
    },
    consentimiento: {
      datos: estado.consentimiento.datos,
      version: datos.config.politicas?.datosVersion ?? '',
      aceptadoEn: creadoEn,
    },
  };
}

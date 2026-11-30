// IT-04: mensaje de WhatsApp del pedido. Función pura, texto exacto (con pruebas).
import { formatearPesos, nombreInspirado } from '../core/format.js';

const LIMITE_CARACTERES_CODIFICADOS = 1800;

const ETIQUETA_PAGO = {
  nequi: 'Nequi',
  transferencia: 'Transferencia',
  daviplata: 'Daviplata',
  contraentrega: 'contra entrega (efectivo o Nequi al recibir)',
};

function lineaItem(item, incluirFragancias) {
  if (item.tipo === 'perfume') {
    return `• ${item.nombre} — ${item.tamanoMl} ml — Envase ${item.envaseNombre} — x${item.cantidad} — ${formatearPesos(item.totalLinea)}`;
  }
  const cantidadTexto = item.cantidad > 1 ? ` — x${item.cantidad}` : '';
  const principal = `• ${item.nombre}${cantidadTexto} — ${formatearPesos(item.totalLinea)}`;
  if (!incluirFragancias) return principal;
  const fragancias = item.fragancias.map((f) => `   – ${nombreInspirado(f.nombre)} — ${f.tamanoMl} ml — Envase ${f.envaseNombre}`);
  return [principal, ...fragancias].join('\n');
}

function construirTexto(pedido, incluirFragancias) {
  const lineasItems = pedido.items.map((item) => lineaItem(item, incluirFragancias));
  const lineas = [
    `Hola, quiero confirmar mi pedido ${pedido.pedidoId} 🛍️`,
    '',
    `*Nombre:* ${pedido.cliente.nombre}`,
    `*Celular:* ${pedido.cliente.celular}`,
    `*Destino:* ${pedido.envio.ciudad}`,
    `*Dirección:* ${pedido.envio.direccion}`,
    `*Pago:* ${ETIQUETA_PAGO[pedido.pago.metodo] ?? pedido.pago.metodo}`,
    '',
    '*Pedido:*',
    ...lineasItems,
  ];
  if (!incluirFragancias) {
    lineas.push(`Detalle de combos en la web: ${pedido.pedidoId}`);
  }
  lineas.push('', `*Productos:* ${formatearPesos(pedido.totales.subtotal)}`);
  lineas.push(`*Envío:* ${pedido.envio.costo === 'gratis' ? 'Gratis' : 'Se confirma por WhatsApp'}`);
  lineas.push(`*Total:* ${formatearPesos(pedido.totales.total)}`);
  return lineas.join('\n');
}

/** Mensaje de WhatsApp del pedido (IT-04). Si supera 1.800 caracteres codificados, omite
 * el detalle de fragancias de los combos y agrega una línea de referencia al pedido. */
export function construirMensajeWhatsApp(pedido) {
  const completo = construirTexto(pedido, true);
  if (encodeURIComponent(completo).length <= LIMITE_CARACTERES_CODIFICADOS) return completo;
  return construirTexto(pedido, false);
}

/** URL de `wa.me` lista para abrir (IT-04). */
export function construirURLWhatsApp(numero, mensaje) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

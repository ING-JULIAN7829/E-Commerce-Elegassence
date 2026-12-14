// IT-02: envío del pedido al webhook de n8n (`config.webhookUrl`).
// El cuerpo es el pedido en JSON "plano" (IT-03): en n8n llega como `body.cliente.nombre`,
// `body.items[0].perfumeId`, `body.totales.total`, etc. (ya no hay que hacer JSON.parse de
// `body.payload`). Como el navegador y n8n están en dominios distintos, esta petición pasa por
// CORS: el nodo Webhook de n8n lo permite con su opción "Allowed Origins" (por defecto `*`).

const ESPERA_MAXIMA_MS = 2500;

/**
 * Envía el pedido a n8n. Devuelve una promesa que NUNCA rechaza y resuelve con el resultado:
 * 'simulado' (sin URL), 'enviado' (n8n respondió 2xx), 'rechazado' (n8n respondió otro estado,
 * p. ej. 404 si el webhook de prueba no está escuchando) o 'error' (red/CORS).
 * @param {string} url
 * @param {object} pedido
 * @param {{fetchFn?: typeof fetch, log?: Console}} [entorno] Inyectable para las pruebas.
 */
export function enviarPedidoAWebhook(url, pedido, { fetchFn = globalThis.fetch?.bind(globalThis), log = console } = {}) {
  if (!url) {
    log.info('[pedido simulado]', pedido.pedidoId); // sin datos personales en la consola
    return Promise.resolve('simulado');
  }
  if (typeof fetchFn !== 'function') return Promise.resolve('error');
  return fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(pedido),
    keepalive: true,
  })
    .then((respuesta) => {
      if (respuesta.ok) {
        log.info('[pedido enviado al webhook]', pedido.pedidoId, url);
        return 'enviado';
      }
      log.warn(`[webhook] n8n respondió ${respuesta.status}. Si es la URL de prueba, el flujo debe estar escuchando ("Execute workflow").`, url);
      return 'rechazado';
    })
    .catch((error) => {
      log.warn('[webhook] no se pudo enviar el pedido (red o CORS):', error?.message ?? error, url);
      return 'error';
    });
}

/** Espera la promesa del envío, pero como máximo `ms`, para no dejar al cliente esperando. */
export function esperarEnvio(promesa, ms = ESPERA_MAXIMA_MS) {
  return Promise.race([promesa, new Promise((resolver) => setTimeout(() => resolver('tiempo'), ms))]);
}

// IT-03: fbp/fbc y UTM para el pedido. Toca cookies/sessionStorage/location (no es core).
const CLAVE_UTM = 'eg_utm';
const CLAVE_FBC_CONSTRUIDO = 'eg_fbc_construido';
const UTM_VACIO = { source: '', medium: '', campaign: '', content: '', term: '' };

function leerCookie(nombre) {
  try {
    const coincidencia = document.cookie.match(new RegExp(`(?:^|; )${nombre}=([^;]*)`));
    return coincidencia ? decodeURIComponent(coincidencia[1]) : '';
  } catch {
    return '';
  }
}

function capturarUTMSiEsPrimeraVez() {
  try {
    if (sessionStorage.getItem(CLAVE_UTM)) return;
    const params = new URLSearchParams(window.location.search);
    const utm = {
      source: params.get('utm_source') ?? '',
      medium: params.get('utm_medium') ?? '',
      campaign: params.get('utm_campaign') ?? '',
      content: params.get('utm_content') ?? '',
      term: params.get('utm_term') ?? '',
    };
    sessionStorage.setItem(CLAVE_UTM, JSON.stringify(utm));
  } catch {
    // Sin sessionStorage el pedido viaja sin UTM; no es crítico.
  }
}

function obtenerUTMGuardado() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_UTM) ?? 'null') ?? UTM_VACIO;
  } catch {
    return UTM_VACIO;
  }
}

function obtenerFbc() {
  const cookie = leerCookie('_fbc');
  if (cookie) return cookie;
  try {
    const guardado = sessionStorage.getItem(CLAVE_FBC_CONSTRUIDO);
    if (guardado) return guardado;
  } catch {
    // seguimos sin fbc construido
  }
  const fbclid = new URLSearchParams(window.location.search).get('fbclid');
  if (!fbclid) return '';
  const construido = `fb.1.${Date.now()}.${fbclid}`;
  try {
    sessionStorage.setItem(CLAVE_FBC_CONSTRUIDO, construido);
  } catch {
    // no se pudo guardar; se reconstruirá en la próxima carga con el mismo fbclid
  }
  return construido;
}

/** Llamar en cada página: guarda los UTM de la primera visita de la sesión (IT-03). */
export function iniciarTracking() {
  capturarUTMSiEsPrimeraVez();
  // Guarda el fbclid de la página de llegada: si el píxel no alcanzó a crear la cookie _fbc
  // (bloqueador, recarga rápida), el checkout igual puede mandar fbc al Purchase.
  obtenerFbc();
}

/** Datos de origen para el pedido (IT-03): URL, referrer, fbp/fbc y UTM guardados. */
export function obtenerOrigen() {
  return {
    url: window.location.href,
    referrer: document.referrer || '',
    fbp: leerCookie('_fbp'),
    fbc: obtenerFbc(),
    // Meta exige client_user_agent en los eventos del servidor con action_source "website" (Purchase).
    userAgent: (typeof navigator !== 'undefined' && navigator.userAgent) || '',
    utm: obtenerUTMGuardado(),
  };
}

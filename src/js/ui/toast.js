// CG-05 / M02 · Aviso "Agregado al carrito": 5 s, miniatura, texto, botón "Ver carrito" y ✕.
// Se pausa mientras el cursor o el foco están encima. Un solo aviso activo a la vez.
const DURACION_MS = 5000;
let aviso = null;
let temporizador = null;
let restante = DURACION_MS;
let inicio = 0;

function programar(ms) {
  clearTimeout(temporizador);
  inicio = Date.now();
  restante = ms;
  temporizador = setTimeout(ocultar, ms);
}

function pausar() {
  clearTimeout(temporizador);
  restante = Math.max(1500, restante - (Date.now() - inicio));
}

function reanudar() {
  programar(restante);
}

function ocultar() {
  clearTimeout(temporizador);
  aviso?.classList.remove('toast--visible');
}

function crearAviso() {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.addEventListener('mouseenter', pausar);
  el.addEventListener('mouseleave', reanudar);
  el.addEventListener('focusin', pausar);
  el.addEventListener('focusout', reanudar);
  document.body.append(el);
  return el;
}

/**
 * Muestra `mensaje` 5 segundos.
 * opciones: { miniatura?: { src, alt }, verCarrito?: boolean }
 */
export function mostrarToast(mensaje, { miniatura = null, verCarrito = false } = {}) {
  aviso ??= crearAviso();
  aviso.textContent = '';
  if (miniatura?.src) {
    const marco = document.createElement('span');
    marco.className = 'toast__miniatura';
    const img = document.createElement('img');
    img.src = miniatura.src;
    img.alt = miniatura.alt ?? '';
    img.width = 48;
    img.height = 48;
    marco.append(img);
    aviso.append(marco);
  }
  const texto = document.createElement('span');
  texto.className = 'toast__texto';
  texto.textContent = mensaje;
  aviso.append(texto);
  if (verCarrito) {
    const ver = document.createElement('button');
    ver.type = 'button';
    ver.className = 'boton boton--oscuro toast__ver';
    ver.textContent = 'Ver carrito';
    ver.addEventListener('click', () => {
      ocultar();
      document.dispatchEvent(new CustomEvent('eg:abrir-carrito'));
    });
    aviso.append(ver);
  }
  const cerrar = document.createElement('button');
  cerrar.type = 'button';
  cerrar.className = 'toast__cerrar';
  cerrar.setAttribute('aria-label', 'Cerrar aviso');
  cerrar.textContent = '✕';
  cerrar.addEventListener('click', ocultar);
  aviso.append(cerrar);

  // Forzar el reflujo para que la entrada se anime también si el aviso ya estaba visible.
  aviso.classList.remove('toast--visible');
  void aviso.offsetWidth;
  aviso.classList.add('toast--visible');
  programar(DURACION_MS);
}

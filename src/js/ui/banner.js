// CG-01 / M02 · Barra de anuncios: un mensaje a la vez (4,5 s) con deslizamiento vertical y fundido.
// El build escribe todos los mensajes en el HTML (el primero activo). Sin JS se queda el primero.
// Pausa con el cursor o el foco encima y con la pestaña oculta. Con movimiento reducido no rota sola:
// aparecen las flechas ‹ › para pasar de mensaje a mano.
const INTERVALO_MS = 4500;

export function iniciarBanner(raiz = document) {
  const contenedor = raiz.querySelector('.banner');
  const mensajes = [...raiz.querySelectorAll('.banner__mensaje')];
  if (!contenedor || mensajes.length <= 1) return;

  let indice = 0;
  let pausado = false;
  let temporizador = null;
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ir(nuevo) {
    if (nuevo === indice) return;
    const saliente = mensajes[indice];
    const entrante = mensajes[nuevo];
    saliente.classList.remove('is-activo');
    saliente.classList.add('is-saliendo');
    entrante.classList.remove('is-saliendo');
    entrante.classList.add('is-activo');
    // El que salió vuelve abajo (sin animación visible: ya está en opacidad 0) para su próxima entrada.
    setTimeout(() => saliente.classList.remove('is-saliendo'), 450);
    indice = nuevo;
  }

  const siguiente = () => ir((indice + 1) % mensajes.length);
  const anterior = () => ir((indice - 1 + mensajes.length) % mensajes.length);

  if (reducido) {
    contenedor.classList.add('banner--manual');
    contenedor.querySelector('[data-banner-anterior]')?.addEventListener('click', anterior);
    contenedor.querySelector('[data-banner-siguiente]')?.addEventListener('click', siguiente);
    return;
  }

  function iniciar() {
    detener();
    if (!pausado && !document.hidden) temporizador = setInterval(siguiente, INTERVALO_MS);
  }
  function detener() {
    clearInterval(temporizador);
    temporizador = null;
  }

  contenedor.addEventListener('mouseenter', () => { pausado = true; detener(); });
  contenedor.addEventListener('mouseleave', () => { pausado = false; iniciar(); });
  contenedor.addEventListener('focusin', () => { pausado = true; detener(); });
  contenedor.addEventListener('focusout', () => { pausado = false; iniciar(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? detener() : iniciar()));
  iniciar();
}

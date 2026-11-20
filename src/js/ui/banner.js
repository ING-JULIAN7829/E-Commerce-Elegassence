// CG-01 · Banner rotativo. El build ya escribió el primer mensaje en el HTML;
// aquí solo se agrega la rotación progresiva (sin JS, o con movimiento reducido,
// el primer mensaje se queda fijo).
import { cargarConfig } from '../core/config.js';

const INTERVALO_FALLBACK_MS = 5000;

export function iniciarBanner(raiz = document) {
  const contenedor = raiz.querySelector('.banner');
  const textoEl = raiz.querySelector('[data-banner-texto]');
  if (!contenedor || !textoEl) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  cargarConfig()
    .then((config) => {
      const mensajes = config.banner?.mensajes ?? [];
      if (mensajes.length <= 1) return;

      let indice = 0;
      let pausado = false;
      const temporizador = setInterval(() => {
        if (pausado) return;
        indice = (indice + 1) % mensajes.length;
        textoEl.textContent = mensajes[indice];
      }, config.banner?.intervaloMs ?? INTERVALO_FALLBACK_MS);

      contenedor.addEventListener('mouseenter', () => { pausado = true; });
      contenedor.addEventListener('mouseleave', () => { pausado = false; });
      contenedor.addEventListener('focusin', () => { pausado = true; });
      contenedor.addEventListener('focusout', () => { pausado = false; });

      return () => clearInterval(temporizador);
    })
    .catch(() => {
      // Si falla la carga de config.json, el primer mensaje (ya escrito por el build) se queda fijo.
    });
}

// M02 · Aparecer al hacer scroll. Un solo IntersectionObserver; cada elemento se anima una vez.
// Sin JS, o con movimiento reducido, todo se ve desde el inicio (el CSS solo oculta con <html class="js">).
const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let observador = null;

function preparar(el) {
  if (el.dataset.revealListo) return;
  el.dataset.revealListo = '1';
  if (reducido() || !observador) return void el.classList.add('is-visible');
  if (el.hasAttribute('data-reveal-stagger')) {
    [...el.children].forEach((hijo, i) => hijo.style.setProperty('--i', Math.min(i, 8) === 8 ? 0 : i));
  }
  observador.observe(el);
}

function buscar(raiz) {
  if (raiz.nodeType !== 1) return;
  if (raiz.matches('[data-reveal], [data-reveal-stagger]')) preparar(raiz);
  raiz.querySelectorAll('[data-reveal], [data-reveal-stagger]').forEach(preparar);
}

export function iniciarMovimiento() {
  if (observador) return;
  if (!('IntersectionObserver' in window)) {
    document.documentElement.classList.remove('js'); // sin IntersectionObserver: todo visible
    return;
  }
  observador = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-visible');
        observador.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }
  );
  buscar(document.body);
  // Lo que se renderiza después con JS (tarjetas, relacionados) también se anima al llegar.
  new MutationObserver((cambios) => cambios.forEach((c) => c.addedNodes.forEach(buscar))).observe(document.body, {
    childList: true,
    subtree: true,
  });
}

/** Duración (ms) de la transición vigente de un elemento: sirve para ocultarlo cuando termina de salir. */
export function duracionMs(el) {
  const d = parseFloat(getComputedStyle(el).transitionDuration) || 0;
  return Math.ceil(d * 1000) + 30;
}

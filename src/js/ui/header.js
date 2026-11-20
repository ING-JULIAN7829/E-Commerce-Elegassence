// CG-02 · Encabezado: menú móvil y contador del carrito. El panel del carrito en sí
// (abrir/cerrar, contenido) vive en ui/cart-dropdown.js.
import { cargarCarrito, totalUnidades } from '../core/cart.js';

function cerrarPanelCarritoSiAbierto(raiz) {
  const panel = raiz.querySelector('[data-panel-carrito]');
  const overlay = raiz.querySelector('[data-cerrar-carrito-overlay]');
  const botonCarrito = raiz.querySelector('[data-abrir-carrito]');
  if (panel && !panel.hidden) {
    panel.hidden = true;
    if (overlay) overlay.hidden = true;
    botonCarrito?.setAttribute('aria-expanded', 'false');
  }
}

export function iniciarMenuMovil(raiz = document) {
  const boton = raiz.querySelector('[data-abrir-menu-movil]');
  const panel = raiz.querySelector('[data-menu-movil]');
  const botonCerrar = raiz.querySelector('[data-cerrar-menu-movil]');
  if (!boton || !panel) return;

  function alPresionarTecla(evento) {
    if (evento.key === 'Escape') cerrar();
  }

  function alHacerClicFuera(evento) {
    if (!panel.contains(evento.target) && evento.target !== boton) cerrar();
  }

  function abrir() {
    cerrarPanelCarritoSiAbierto(raiz);
    panel.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    (panel.querySelector('a, button'))?.focus();
    document.addEventListener('keydown', alPresionarTecla);
    document.addEventListener('click', alHacerClicFuera, true);
  }

  function cerrar() {
    if (panel.hidden) return;
    panel.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', alPresionarTecla);
    document.removeEventListener('click', alHacerClicFuera, true);
    boton.focus();
  }

  boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
  botonCerrar?.addEventListener('click', cerrar);
  raiz.querySelectorAll('[data-enlace-menu-movil]').forEach((enlace) => enlace.addEventListener('click', cerrar));

  return { abrir, cerrar };
}

/** Contador del carrito (CG-02): suma de cantidades, oculto si es 0, anunciado para lectores de pantalla. */
export function iniciarContadorCarrito(raiz = document) {
  const contador = raiz.querySelector('[data-contador-carrito]');
  const anuncio = raiz.querySelector('[data-anuncio-carrito]');
  if (!contador) return;

  function actualizar() {
    const total = totalUnidades(cargarCarrito());
    contador.textContent = String(total);
    contador.hidden = total === 0;
    if (anuncio) anuncio.textContent = total === 0 ? 'Carrito vacío' : `${total} producto(s) en el carrito`;
  }

  actualizar();
  document.addEventListener('eg:cart-changed', actualizar);
  return actualizar;
}

export function iniciarEncabezado(raiz = document) {
  iniciarMenuMovil(raiz);
  iniciarContadorCarrito(raiz);
}

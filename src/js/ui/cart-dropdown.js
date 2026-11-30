// CG-04 · Carrito desplegable: abrir/cerrar, construir el contenido desde core/cart.js +
// core/pricing.js + core/zone.js, y mantenerlo sincronizado con `eg:cart-changed` / `eg:zone-changed`.
import { cargarDatosTienda } from '../core/config.js';
import { obtenerZona } from '../core/zone.js';
import {
  cargarCarrito,
  guardarCarrito,
  depurarCarrito,
  establecerCantidad,
  quitarLinea,
  escucharCambiosEntrePestanas,
  urlCompletarCombo,
} from '../core/cart.js';
import { calcularCarrito } from '../core/pricing.js';
import { formatearPesos } from '../core/format.js';
import { mostrarToast } from './toast.js';
import { duracionMs } from './motion.js';

const SELECTORES_ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled])';

function crear(etiqueta, props = {}, hijos = []) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(props)) {
    if (clave === 'texto') el.textContent = valor;
    else if (clave.includes('-') || clave === 'role' || clave === 'for') el.setAttribute(clave, valor);
    else el[clave] = valor;
  }
  for (const hijo of hijos) if (hijo) el.append(hijo);
  return el;
}

function cerrarMenuMovilSiAbierto(raiz) {
  const panel = raiz.querySelector('[data-menu-movil]');
  const boton = raiz.querySelector('[data-abrir-menu-movil]');
  if (panel && !panel.hidden) {
    panel.hidden = true;
    boton?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
}

export function iniciarCarritoDesplegable(raiz = document) {
  const boton = raiz.querySelector('[data-abrir-carrito]');
  const panel = raiz.querySelector('[data-panel-carrito]');
  const overlay = raiz.querySelector('[data-cerrar-carrito-overlay]');
  const botonCerrar = raiz.querySelector('[data-cerrar-carrito]');
  const titulo = raiz.querySelector('[data-carrito-titulo]');
  const cuerpo = raiz.querySelector('[data-carrito-cuerpo]');
  if (!boton || !panel || !cuerpo) return;

  let datosTienda = null;
  cargarDatosTienda()
    .then((datos) => {
      datosTienda = datos;
      const { carrito, descartadas } = depurarCarrito(cargarCarrito(), datos.perfumes);
      if (descartadas.length > 0) {
        guardarCarrito(carrito);
        document.dispatchEvent(new CustomEvent('eg:cart-changed'));
        mostrarToast('Quitamos del carrito un perfume que ya no está disponible');
      }
      renderizar();
    })
    .catch(() => {});

  function renderizar() {
    cuerpo.textContent = '';
    if (!datosTienda) return;
    const carrito = cargarCarrito();
    if (carrito.lineas.length === 0) {
      cuerpo.append(crear('div', { className: 'carrito-panel__scroll' }, [renderizarVacio()]));
      return;
    }
    // El destino (Bogotá / otra ciudad) se confirma en el checkout; aquí solo se usa el guardado.
    const resultado = calcularCarrito(carrito.lineas, obtenerZona(), datosTienda);
    cuerpo.append(
      crear('div', { className: 'carrito-panel__scroll' }, [renderizarLista(resultado), renderizarAviso(resultado)]),
      renderizarPie(resultado)
    );
  }

  function renderizarVacio() {
    return crear('div', { className: 'carrito-panel__vacio' }, [
      crear('p', { className: 'carrito-panel__vacio-texto', texto: 'Tu carrito está vacío. Agrega perfumes o un combo para empezar.' }),
      crear('a', { className: 'boton boton--oscuro', href: '/catalogo/', texto: 'Ver el catálogo' }),
    ]);
  }

  function renderizarLista(resultado) {
    const lista = crear('ul', { className: 'carrito-lista' });
    for (const linea of resultado.lineas) {
      lista.append(renderizarLinea(linea));
    }
    return lista;
  }

  const ICONO_QUITAR =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>';

  function renderizarLinea(linea) {
    const miniatura = crear('div', { className: 'ph carrito-linea__miniatura', 'aria-hidden': 'true' });

    const menos = crear('button', { type: 'button', 'aria-label': 'Quitar uno', texto: '−' });
    const valor = crear('span', { className: 'carrito-linea__cantidad-valor', texto: String(linea.cantidad), 'aria-live': 'polite' });
    const mas = crear('button', { type: 'button', 'aria-label': 'Agregar uno', texto: '+' });
    menos.disabled = linea.cantidad <= 1;
    mas.disabled = linea.cantidad >= 10;
    menos.addEventListener('click', () => cambiarCantidad(linea.key, linea.cantidad - 1));
    mas.addEventListener('click', () => cambiarCantidad(linea.key, linea.cantidad + 1));

    const grupoCantidad = crear('div', { className: 'carrito-linea__cantidad', role: 'group', 'aria-label': `Cantidad de ${linea.nombre}` }, [
      menos,
      valor,
      mas,
    ]);

    const botonQuitar = crear('button', {
      type: 'button',
      className: 'carrito-linea__quitar',
      'aria-label': `Quitar ${linea.nombre}`,
    });
    botonQuitar.innerHTML = ICONO_QUITAR;
    botonQuitar.addEventListener('click', () => quitar(linea.key));

    return crear('li', { className: `carrito-linea${linea.incompleto ? ' carrito-linea--pendiente' : ''}` }, [
      miniatura,
      crear('div', { className: 'carrito-linea__info' }, [
        crear('div', { className: 'carrito-linea__cabecera' }, [
          crear('span', { className: 'carrito-linea__nombre', texto: linea.nombre }),
          botonQuitar,
        ]),
        crear('span', { className: 'carrito-linea__detalle', texto: linea.detalle }),
        linea.incompleto
          ? crear('span', { className: 'carrito-linea__pendiente' }, [
              document.createTextNode('Falta elegir el envase de cada fragancia. '),
              crear('a', { href: urlCompletarCombo(linea.key), texto: 'Completar combo' }),
            ])
          : null,
        crear('div', { className: 'carrito-linea__controles' }, [
          grupoCantidad,
          crear('span', { className: 'carrito-linea__total', texto: formatearPesos(linea.totalLinea) }),
        ]),
      ]),
    ]);
  }

  function renderizarAviso(resultado) {
    if (resultado.descuentoActivo) return null;
    const texto = `Agrega ${formatearPesos(resultado.faltaParaMinimo)} más y paga el precio con descuento (ahorras ${formatearPesos(resultado.ahorroPotencial)}) y envío gratis.`;
    return crear('p', { className: 'carrito-panel__aviso', texto });
  }

  // Pie fijo del carrito: subtotal, nota de envío y botones. El destino y el costo del envío se
  // confirman en el checkout. Con combos sin envases elegidos no se puede finalizar (RN-07b):
  // botón bloqueado, aviso y enlace a la página "Completar combo".
  function renderizarPie(resultado) {
    const incompletos = resultado.combosIncompletos;
    const hijos = [
      crear('div', { className: 'carrito-panel__subtotal' }, [
        crear('span', { className: 'carrito-panel__subtotal-etiqueta', texto: 'Subtotal' }),
        crear('span', { className: 'carrito-panel__subtotal-valor', texto: formatearPesos(resultado.subtotal) }),
      ]),
      crear('p', { className: 'carrito-panel__envio', texto: 'El envío se confirma al finalizar el pedido.' }),
    ];

    if (incompletos.length > 0) {
      const finalizar = crear('button', {
        type: 'button',
        className: 'boton boton--oscuro',
        texto: 'Finalizar pedido',
        'aria-describedby': 'carrito-bloqueo',
      });
      finalizar.disabled = true;
      hijos.push(
        crear('p', {
          id: 'carrito-bloqueo',
          className: 'carrito-panel__bloqueo',
          role: 'status',
          texto: 'Completa el detalle de tu combo (envase de cada fragancia) para finalizar.',
        }),
        crear('a', { className: 'boton boton--oscuro', href: urlCompletarCombo(incompletos[0]), texto: 'Completar combo' }),
        finalizar
      );
    } else {
      hijos.push(crear('a', { className: 'boton boton--oscuro', href: '/finalizar-pedido/', texto: 'Finalizar pedido' }));
    }

    const seguir = crear('button', { type: 'button', className: 'boton boton--contorno', texto: 'Seguir comprando' });
    seguir.addEventListener('click', cerrar);
    hijos.push(seguir);
    return crear('div', { className: 'carrito-panel__pie' }, hijos);
  }

  function cambiarCantidad(key, cantidad) {
    const actualizado = establecerCantidad(cargarCarrito(), key, cantidad);
    guardarCarrito(actualizado);
    document.dispatchEvent(new CustomEvent('eg:cart-changed'));
  }

  function quitar(key) {
    const actualizado = quitarLinea(cargarCarrito(), key);
    guardarCarrito(actualizado);
    document.dispatchEvent(new CustomEvent('eg:cart-changed'));
  }

  function atraparFoco(evento) {
    if (evento.key === 'Escape') {
      cerrar();
      return;
    }
    if (evento.key !== 'Tab') return;
    const enfocables = [...panel.querySelectorAll(SELECTORES_ENFOCABLES)];
    if (enfocables.length === 0) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  }

  function abrir() {
    cerrarMenuMovilSiAbierto(raiz);
    renderizar();
    panel.classList.remove('saliendo');
    overlay?.classList.remove('saliendo');
    panel.hidden = false;
    panel.classList.add('entrando');
    if (overlay) {
      overlay.hidden = false;
      overlay.classList.add('entrando');
    }
    boton.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    titulo?.focus();
    document.addEventListener('keydown', atraparFoco);
  }

  function cerrar() {
    if (panel.hidden || panel.classList.contains('saliendo')) return;
    boton.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', atraparFoco);
    boton.focus();
    // Sale con la animación inversa y recién después se oculta.
    panel.classList.remove('entrando');
    overlay?.classList.remove('entrando');
    panel.classList.add('saliendo');
    overlay?.classList.add('saliendo');
    setTimeout(() => {
      panel.classList.remove('saliendo');
      overlay?.classList.remove('saliendo');
      panel.hidden = true;
      if (overlay) overlay.hidden = true;
    }, duracionMs(panel));
  }

  boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
  botonCerrar?.addEventListener('click', cerrar);
  overlay?.addEventListener('click', cerrar);
  // El aviso "Agregado al carrito" (y el armador de combos) abren el carrito con este evento.
  document.addEventListener('eg:abrir-carrito', () => {
    if (panel.hidden) abrir();
  });

  document.addEventListener('eg:cart-changed', () => {
    if (!panel.hidden) renderizar();
  });
  document.addEventListener('eg:zone-changed', () => {
    if (!panel.hidden) renderizar();
  });
  escucharCambiosEntrePestanas(() => {
    if (!panel.hidden) renderizar();
  });

  return { abrir, cerrar };
}

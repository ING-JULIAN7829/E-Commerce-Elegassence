// CG-04 · Carrito desplegable: abrir/cerrar, construir el contenido desde core/cart.js +
// core/pricing.js + core/zone.js, y mantenerlo sincronizado con `eg:cart-changed` / `eg:zone-changed`.
import { cargarDatosTienda } from '../core/config.js';
import { obtenerZona, establecerZona } from '../core/zone.js';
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
      cuerpo.append(renderizarVacio());
      return;
    }
    const zona = obtenerZona();
    const resultado = calcularCarrito(carrito.lineas, zona, datosTienda);
    // `append(null)` escribiría el texto "null": se descartan los bloques vacíos.
    cuerpo.append(
      ...[renderizarLista(resultado), renderizarSelectorZona(zona), renderizarAviso(resultado), renderizarSubtotal(resultado)].filter(Boolean)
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
      texto: '🗑',
    });
    botonQuitar.addEventListener('click', () => quitar(linea.key));

    return crear('li', { className: 'carrito-linea' }, [
      miniatura,
      crear('div', { className: 'carrito-linea__info' }, [
        crear('span', { className: 'carrito-linea__nombre', texto: linea.nombre }),
        crear('span', { className: 'carrito-linea__detalle', texto: linea.detalle }),
        linea.incompleto
          ? crear('span', { className: 'carrito-linea__pendiente' }, [
              document.createTextNode('Falta elegir los envases. '),
              crear('a', { href: urlCompletarCombo(linea.key), texto: 'Completar combo' }),
            ])
          : null,
        crear('div', { className: 'carrito-linea__controles' }, [
          grupoCantidad,
          crear('span', { className: 'carrito-linea__total', texto: formatearPesos(linea.totalLinea) }),
          botonQuitar,
        ]),
      ]),
    ]);
  }

  function renderizarSelectorZona(zona) {
    const grupo = crear('div', { className: 'selector-zona__grupo', role: 'group', 'aria-label': 'Destino del envío' });
    for (const [valorZona, texto] of [['bogota', 'Bogotá'], ['nacional', 'Otra ciudad']]) {
      const id = `zona-carrito-${valorZona}`;
      const input = crear('input', { type: 'radio', name: 'zona-carrito', id, className: 'selector-zona__input' });
      input.checked = zona === valorZona;
      input.addEventListener('change', () => {
        establecerZona(valorZona);
        renderizar();
      });
      const etiqueta = crear('label', { for: id, className: 'selector-zona__etiqueta-opcion', texto });
      grupo.append(crear('span', { className: 'selector-zona__opcion' }, [input, etiqueta]));
    }
    return crear('div', { className: 'selector-zona' }, [
      crear('span', { className: 'selector-zona__etiqueta', texto: 'Envío a:' }),
      grupo,
    ]);
  }

  function renderizarAviso(resultado) {
    if (resultado.descuentoActivo) return null;
    const texto = `Agrega ${formatearPesos(resultado.faltaParaMinimo)} más y paga el precio con descuento (ahorras ${formatearPesos(resultado.ahorroPotencial)}) y envío gratis.`;
    return crear('p', { className: 'carrito-panel__aviso', texto });
  }

  // Con combos sin envases elegidos no se puede finalizar (RN-07b): botón bloqueado, aviso y
  // enlace a la página "Completar combo".
  function botonFinalizarBloqueado(resultado) {
    const boton = crear('button', { type: 'button', className: 'boton boton--oscuro', texto: 'Finalizar pedido', 'aria-describedby': 'carrito-bloqueo' });
    boton.disabled = true;
    const enlace = crear('a', { className: 'boton boton--oscuro', href: urlCompletarCombo(resultado.combosIncompletos[0]), texto: 'Completar combo' });
    return crear('div', { className: 'carrito-panel__bloqueo-grupo' }, [
      boton,
      crear('p', {
        id: 'carrito-bloqueo',
        className: 'carrito-panel__bloqueo',
        role: 'status',
        texto: 'Completa el detalle de tu combo (elige sus envases) para finalizar el pedido.',
      }),
      enlace,
    ]);
  }

  function renderizarSubtotal(resultado) {
    return crear('div', {}, [
      crear('div', { className: 'carrito-panel__subtotal' }, [
        crear('span', { className: 'carrito-panel__subtotal-etiqueta', texto: 'Subtotal' }),
        crear('span', { className: 'carrito-panel__subtotal-valor', texto: formatearPesos(resultado.subtotal) }),
      ]),
      crear('p', {
        className: 'carrito-panel__envio',
        texto: resultado.envio === 'gratis' ? 'Envío: Gratis' : 'Envío: se confirma por WhatsApp',
      }),
      resultado.combosIncompletos.length > 0 ? botonFinalizarBloqueado(resultado) : crear('a', { className: 'boton boton--oscuro', href: '/finalizar-pedido/', texto: 'Finalizar pedido' }),
      (() => {
        const seguir = crear('button', { type: 'button', className: 'boton boton--contorno', texto: 'Seguir comprando' });
        seguir.addEventListener('click', cerrar);
        return seguir;
      })(),
    ]);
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
    panel.hidden = false;
    if (overlay) overlay.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    titulo?.focus();
    document.addEventListener('keydown', atraparFoco);
  }

  function cerrar() {
    if (panel.hidden) return;
    panel.hidden = true;
    if (overlay) overlay.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', atraparFoco);
    boton.focus();
  }

  boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar()));
  botonCerrar?.addEventListener('click', cerrar);
  overlay?.addEventListener('click', cerrar);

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

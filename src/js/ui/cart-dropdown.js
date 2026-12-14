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
} from '../core/cart.js';
import { calcularCarrito } from '../core/pricing.js';
import { formatearPesos, textoEnvio, etiquetaTotal, avisosDeAvance } from '../core/format.js';
import { mostrarToast } from './toast.js';
import { duracionMs } from './motion.js';
import { crearMiniaturaEnvase, crearSublistaFragancias } from './envase-foto.js';

const SELECTORES_ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])';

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
      // Al cargar se revisa el carrito: se descartan perfumes que ya no están y combos inválidos (M08).
      const { carrito, descartadas, combosDescartados, cambio } = depurarCarrito(cargarCarrito(), datos.perfumes, datos);
      if (cambio) {
        guardarCarrito(carrito);
        document.dispatchEvent(new CustomEvent('eg:cart-changed'));
      }
      if (combosDescartados.length > 0) mostrarToast('Revisamos tu carrito: quitamos un combo incompleto');
      else if (descartadas.length > 0) mostrarToast('Quitamos del carrito un perfume que ya no está disponible');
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
    // El destino se elige en el pie del carrito (y también en el checkout): ambos usan la misma zona guardada.
    const resultado = calcularCarrito(carrito.lineas, obtenerZona(), datosTienda);
    cuerpo.append(
      crear('div', { className: 'carrito-panel__scroll' }, [renderizarLista(resultado), renderizarAviso(resultado)]),
      renderizarPie(resultado)
    );
    if (reenfocarDestino) {
      reenfocarDestino = false;
      cuerpo.querySelector('[data-carrito-destino]')?.focus();
    }
  }

  // Al cambiar el destino el pie se vuelve a pintar: el foco se devuelve al selector para seguir con teclado.
  let reenfocarDestino = false;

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
    const esCombo = linea.tipo === 'combo';
    // Perfume suelto: miniatura del envase elegido (56 px). Combo: cabecera con nombre y precio y,
    // debajo, sus fragancias con la miniatura de cada envase.
    const miniatura = esCombo
      ? null
      : crearMiniaturaEnvase({ imagen: linea.envase?.imagen, nombre: linea.envase?.nombre ?? '', tamano: linea.tamano, ancho: linea.envase?.ancho, alto: linea.envase?.alto }, 56, 'carrito-linea__miniatura');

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

    return crear('li', { className: `carrito-linea${esCombo ? ' carrito-linea--combo' : ''}` }, [
      miniatura,
      crear('div', { className: 'carrito-linea__info' }, [
        crear('div', { className: 'carrito-linea__cabecera' }, [
          crear('span', { className: 'carrito-linea__nombre', texto: linea.nombre }),
          botonQuitar,
        ]),
        esCombo ? crearSublistaFragancias(linea.fragancias, { clase: 'carrito-sublista' }) : crear('span', { className: 'carrito-linea__detalle', texto: linea.detalle }),
        crear('div', { className: 'carrito-linea__controles' }, [
          grupoCantidad,
          crear('span', { className: 'carrito-linea__total', texto: formatearPesos(linea.totalLinea) }),
        ]),
      ]),
    ]);
  }

  function renderizarAviso(resultado) {
    const avisos = avisosDeAvance(resultado);
    if (avisos.length === 0) return null;
    return crear('p', { className: 'carrito-panel__aviso', texto: avisos.join(' ') });
  }

  function renderizarDestino() {
    const select = crear('select', { id: 'carrito-destino', className: 'carrito-panel__destino', 'data-carrito-destino': '' });
    for (const [valor, zona] of Object.entries(datosTienda.config.zonas)) {
      select.append(crear('option', { value: valor, texto: zona.etiqueta }));
    }
    select.value = obtenerZona();
    select.addEventListener('change', () => {
      reenfocarDestino = true;
      establecerZona(select.value); // el valor siempre cambia: dispara eg:zone-changed y se repinta
    });
    return crear('div', { className: 'carrito-panel__fila' }, [
      crear('label', { htmlFor: 'carrito-destino', className: 'carrito-panel__subtotal-etiqueta', texto: 'Destino' }),
      select,
    ]);
  }

  function renderizarFila(etiqueta, valor, clase = '') {
    return crear('div', { className: `carrito-panel__fila ${clase}`.trim() }, [
      crear('span', { className: 'carrito-panel__subtotal-etiqueta', texto: etiqueta }),
      crear('span', { className: 'carrito-panel__fila-valor', texto: valor }),
    ]);
  }

  // Pie fijo del carrito: destino, Productos / Envío / Total (se anuncian con aria-live al cambiar) y botones.
  // Con M08 el envase de cada fragancia ya se eligió en el armador, así que se puede ir directo a "Finalizar pedido".
  function renderizarPie(resultado) {
    const totales = crear('div', { className: 'carrito-panel__totales', 'aria-live': 'polite', 'aria-atomic': 'true' }, [
      renderizarFila('Productos', formatearPesos(resultado.subtotal)),
      renderizarFila('Envío', textoEnvio(resultado.envio, resultado.costoEnvio)),
      renderizarFila(etiquetaTotal(resultado.envio), formatearPesos(resultado.total), 'carrito-panel__fila--total'),
    ]);
    const hijos = [renderizarDestino(), totales];
    if (resultado.envio === 'estimado') {
      hijos.push(crear('p', { className: 'carrito-panel__envio', texto: 'Te confirmamos el valor exacto por WhatsApp antes de que pagues.' }));
    }
    hijos.push(crear('a', { className: 'boton boton--oscuro', href: '/finalizar-pedido/', texto: 'Finalizar pedido' }));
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

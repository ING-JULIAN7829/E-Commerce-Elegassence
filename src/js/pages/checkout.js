// Página Finalizar pedido (08-checkout.md, 10-integraciones.md): formulario, resumen,
// validación y el flujo de envío (CK-05).
import { cargarDatosTienda } from '../core/config.js';
import { obtenerZona, establecerZona } from '../core/zone.js';
import { cargarCarrito, guardarCarrito, crearCarritoVacio, depurarCarrito, urlCompletarCombo } from '../core/cart.js';
import { calcularCarrito } from '../core/pricing.js';
import { formatearPesos } from '../core/format.js';
import { construirPedido, normalizarCelular, generarPedidoId } from '../integrations/order.js';
import { construirMensajeWhatsApp, construirURLWhatsApp } from '../integrations/whatsapp.js';
import { obtenerOrigen, iniciarTracking } from '../integrations/tracking.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';

const CLAVE_ENVIADO = 'eg_pedido_enviado';
const CIUDAD_BOGOTA = 'Bogotá D.C.';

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

function leerEstadoEnviado() {
  try {
    const crudo = sessionStorage.getItem(CLAVE_ENVIADO);
    return crudo ? JSON.parse(crudo) : null;
  } catch {
    return null;
  }
}

function limpiarEstadoEnviado() {
  try {
    sessionStorage.removeItem(CLAVE_ENVIADO);
  } catch {
    // Sin sessionStorage no hay estado que limpiar.
  }
}

function guardarEstadoEnviado(valor) {
  try {
    sessionStorage.setItem(CLAVE_ENVIADO, JSON.stringify(valor));
  } catch {
    // Si falla, el usuario igual ve la pantalla de gracias en esta carga; al recargar
    // volvería al formulario con el carrito ya vacío (no se puede reenviar el mismo pedido).
  }
}

function enviarAWebhook(url, pedido) {
  if (!url) {
    console.info('[pedido simulado]', pedido);
    return;
  }
  const cuerpo = new URLSearchParams({ payload: JSON.stringify(pedido) });
  let enviado = false;
  if (typeof navigator.sendBeacon === 'function') {
    enviado = navigator.sendBeacon(url, cuerpo);
  }
  if (!enviado) {
    fetch(url, { method: 'POST', body: cuerpo, keepalive: true, mode: 'no-cors' }).catch(() => {});
  }
  // Rastro para depurar (el navegador no puede leer la respuesta de n8n): en la pestaña Red de
  // las herramientas del navegador aparece la petición POST a esta URL.
  console.info('[pedido enviado al webhook]', pedido.pedidoId, url);
}

function abrirWhatsApp(url) {
  const ventana = window.open(url, '_blank');
  if (!ventana) window.location.href = url;
}

export function iniciarCheckout(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  const carritoDesplegable = iniciarCarritoDesplegable(raiz);

  const estadoVacio = raiz.querySelector('[data-estado-vacio]');
  const estadoEnviado = raiz.querySelector('[data-estado-enviado]');
  const estadoFormulario = raiz.querySelector('[data-estado-formulario]');
  if (!estadoFormulario) return;

  // El formulario está visible por defecto en el HTML (es el caso común: para llegar
  // aquí casi siempre hay algo en el carrito) para no saltar el layout mientras carga
  // JS (QA-01, CLS). Si no aplica, se oculta y se muestra el estado que corresponda.

  // 1. ¿Ya se envió un pedido en esta sesión? (CK-05 paso 5; recargar no reenvía nada).
  // La pantalla de "Gracias" solo se muestra mientras el carrito siga vacío (justo después de
  // enviar, o al recargar). Si el cliente ya agregó productos para una compra nueva, se descarta
  // el estado anterior y se muestra el formulario: antes quedaba pegada toda la sesión.
  let enviado = leerEstadoEnviado();
  if (enviado && cargarCarrito().lineas.length > 0) {
    limpiarEstadoEnviado();
    enviado = null;
  }
  if (enviado) {
    estadoFormulario.hidden = true;
    estadoEnviado.hidden = false;
    raiz.querySelector('[data-gracias-nombre]').textContent = `Gracias, ${enviado.primerNombre}`;
    raiz.querySelector('[data-pedido-id-texto]').textContent = `Pedido ${enviado.pedidoId}`;
    raiz.querySelector('[data-reabrir-whatsapp]')?.addEventListener('click', () => abrirWhatsApp(enviado.urlWhatsApp));
    return;
  }

  // 2. Carrito vacío (CK-01.2): se revisa ya mismo, sin esperar los datos de la tienda
  // (cargarCarrito es una lectura local instantánea), para no mostrar el formulario
  // un instante y luego taparlo con el estado vacío (CLS, QA-01).
  if (cargarCarrito().lineas.length === 0) {
    estadoFormulario.hidden = true;
    estadoVacio.hidden = false;
    return;
  }

  cargarDatosTienda().then((datos) => {
    const { carrito, descartadas } = depurarCarrito(cargarCarrito(), datos.perfumes);
    if (descartadas.length > 0) {
      guardarCarrito(carrito);
      mostrarToast('Quitamos del carrito un perfume que ya no está disponible');
    }

    // El carrito tenía líneas, pero todas resultaron inválidas al depurar: también vacío.
    if (carrito.lineas.length === 0) {
      estadoFormulario.hidden = true;
      estadoVacio.hidden = false;
      return;
    }

    // 3. Formulario + resumen (CK-01.1): ya está visible, solo falta cablearlo.
    iniciarFormulario(raiz, datos, carritoDesplegable);
  });
}

function iniciarFormulario(raiz, datos, carritoDesplegable) {
  const campos = {
    nombre: raiz.querySelector('[data-campo="nombre"]'),
    celular: raiz.querySelector('[data-campo="celular"]'),
    direccion: raiz.querySelector('[data-campo="direccion"]'),
    ciudad: raiz.querySelector('[data-campo="ciudad"]'),
    autorizacion: raiz.querySelector('[data-campo="autorizacion"]'),
  };
  const pagoInputs = [...raiz.querySelectorAll('[data-campo="pago"]')];
  const campoCiudadWrap = raiz.querySelector('[data-campo-ciudad]');
  const notaEnvio = raiz.querySelector('[data-nota-envio]');
  const contenedorZona = raiz.querySelector('[data-selector-zona-checkout]');
  const resumenLineas = raiz.querySelector('[data-resumen-lineas]');
  const resumenTotales = raiz.querySelector('[data-resumen-totales]');
  const resumenAviso = raiz.querySelector('[data-resumen-aviso]');
  const errorGeneral = raiz.querySelector('[data-error-general]');
  const botonConfirmar = raiz.querySelector('[data-confirmar]');
  const barraFija = raiz.querySelector('[data-barra-fija-checkout]');
  const barraFijaTotal = raiz.querySelector('[data-barra-fija-total]');
  const botonConfirmarFijo = raiz.querySelector('[data-confirmar-fijo]');
  const trampa = raiz.querySelector('[data-campo-trampa]');

  function obtenerResultado() {
    const carrito = cargarCarrito();
    return calcularCarrito(carrito.lineas, obtenerZona(), datos);
  }

  function renderizarSelectorZona() {
    // Al repintar el selector se conserva el foco (teclado y lectores de pantalla).
    const focoPrevio = contenedorZona.contains(document.activeElement) ? document.activeElement.id : '';
    contenedorZona.textContent = '';
    const zona = obtenerZona();
    const grupo = crear('div', { className: 'selector-zona__grupo', role: 'group', 'aria-label': 'Destino del envío' });
    for (const [valorZona, texto] of [['bogota', 'Bogotá'], ['nacional', 'Otra ciudad']]) {
      const id = `zona-checkout-${valorZona}`;
      const input = crear('input', { type: 'radio', name: 'zona-checkout', id, className: 'selector-zona__input' });
      input.checked = zona === valorZona;
      input.addEventListener('change', () => {
        establecerZona(valorZona);
        renderizarTodo();
      });
      const etiqueta = crear('label', { for: id, className: 'selector-zona__etiqueta-opcion', texto });
      grupo.append(crear('span', { className: 'selector-zona__opcion' }, [input, etiqueta]));
    }
    contenedorZona.append(
      crear('span', { className: 'selector-zona__etiqueta', texto: 'Envío a:' }),
      grupo
    );
    if (focoPrevio) contenedorZona.querySelector(`#${focoPrevio}`)?.focus();
  }

  function renderizarNotaEnvio(resultado) {
    notaEnvio.textContent = '';
    const zona = obtenerZona();
    const primera =
      zona === 'bogota'
        ? 'Domicilio en Bogotá. Preparación y entrega en máximo 3 días hábiles.'
        : 'Envíos nacionales. El tiempo y el costo del envío se confirman por WhatsApp.';
    const segunda = resultado.descuentoActivo
      ? 'Envío gratis en tu pedido.'
      : 'Envío gratis desde $45.000 (Bogotá) / $100.000 (otras ciudades). Si no llegas, el costo se confirma por WhatsApp.';
    notaEnvio.append(crear('p', { className: 'checkout-nota', texto: primera }), crear('p', { className: 'checkout-nota', texto: segunda }));
    // La ciudad siempre se ve (como en el diseño): con Bogotá va fija y de solo lectura;
    // con "Otra ciudad" la escribe el cliente.
    campoCiudadWrap.hidden = false;
    if (zona === 'bogota') {
      campos.ciudad.value = CIUDAD_BOGOTA;
      campos.ciudad.readOnly = true;
      mostrarError('ciudad', null);
    } else {
      if (campos.ciudad.readOnly || campos.ciudad.value === CIUDAD_BOGOTA) campos.ciudad.value = '';
      campos.ciudad.readOnly = false;
    }
  }

  function renderizarResumen(resultado) {
    resumenLineas.textContent = '';
    for (const linea of resultado.lineas) {
      resumenLineas.append(
        crear('li', { className: 'checkout-resumen__linea' }, [
          crear('span', {}, [
            crear('span', { className: 'checkout-resumen__linea-nombre', texto: `${linea.nombre} × ${linea.cantidad}` }),
            crear('span', { className: 'checkout-resumen__linea-detalle', texto: linea.detalle }),
            linea.incompleto
              ? crear('span', { className: 'checkout-resumen__pendiente' }, [
                  document.createTextNode('Falta elegir el envase de cada fragancia. '),
                  crear('a', { href: urlCompletarCombo(linea.key), texto: 'Completar combo' }),
                ])
              : null,
          ]),
          crear('span', { className: 'checkout-resumen__linea-total', texto: formatearPesos(linea.totalLinea) }),
        ])
      );
    }

    resumenTotales.textContent = '';
    const hayPerfumesSueltos = resultado.lineas.some((l) => l.tipo === 'perfume');
    resumenTotales.append(
      crear('div', { className: 'checkout-resumen__fila' }, [
        crear('dt', { texto: `Productos (${resultado.lineas.reduce((s, l) => s + l.cantidad, 0)})` }),
        crear('dd', { texto: formatearPesos(resultado.subtotal) }),
      ])
    );
    if (resultado.descuentoActivo && resultado.ahorro > 0 && hayPerfumesSueltos) {
      resumenTotales.append(
        crear('div', { className: 'checkout-resumen__fila' }, [
          crear('dt', { texto: 'Ahorro por descuento' }),
          crear('dd', { texto: `−${formatearPesos(resultado.ahorro)}` }),
        ])
      );
    }
    resumenTotales.append(
      crear('div', { className: 'checkout-resumen__fila' }, [
        crear('dt', { texto: 'Envío' }),
        crear('dd', { texto: resultado.envio === 'gratis' ? 'Gratis' : 'Se confirma por WhatsApp' }),
      ]),
      crear('div', { className: 'checkout-resumen__fila checkout-resumen__fila--total' }, [
        crear('dt', { texto: 'Total' }),
        crear('dd', { texto: formatearPesos(resultado.total) }),
      ])
    );

    if (!resultado.descuentoActivo && hayPerfumesSueltos) {
      resumenAviso.hidden = false;
      resumenAviso.textContent = '';
      resumenAviso.append(
        document.createTextNode(
          `Agrega ${formatearPesos(resultado.faltaParaMinimo)} más y paga el precio con descuento (ahorras ${formatearPesos(resultado.ahorroPotencial)}) y envío gratis. `
        ),
        crear('a', { href: '/catalogo/', texto: 'Seguir comprando' })
      );
    } else {
      resumenAviso.hidden = true;
    }

    barraFijaTotal.textContent = `Total ${formatearPesos(resultado.total)}`;

    // Combos sin envases (RN-07b): se bloquea finalizar y se explica cómo completarlos.
    const incompletos = resultado.combosIncompletos;
    const bloqueo = raiz.querySelector('[data-resumen-bloqueo]');
    if (bloqueo) {
      bloqueo.hidden = incompletos.length === 0;
      bloqueo.textContent = '';
      if (incompletos.length > 0) {
        bloqueo.append(
          document.createTextNode('Completa el detalle de tu combo (envase de cada fragancia) para finalizar. '),
          crear('a', { href: urlCompletarCombo(incompletos[0]), texto: 'Completar combo' })
        );
      }
    }
    botonConfirmar.disabled = incompletos.length > 0;
    // En móvil, la barra fija no puede finalizar: su botón pasa a llevar a "Completar combo".
    if (botonConfirmarFijo) {
      botonConfirmarFijo.disabled = false;
      botonConfirmarFijo.textContent = incompletos.length > 0 ? 'Completar combo' : 'Confirmar pedido';
    }
  }

  function renderizarTodo() {
    const resultado = obtenerResultado();
    renderizarSelectorZona();
    renderizarNotaEnvio(resultado);
    renderizarResumen(resultado);
    return resultado;
  }

  // --- Validación (CK-02, CK-04) ---

  function mostrarError(nombre, mensaje) {
    const error = raiz.querySelector(`#error-${nombre}`);
    if (error) {
      error.textContent = mensaje ?? '';
      error.hidden = !mensaje;
    }
    if (nombre === 'pago') {
      pagoInputs.forEach((i) => i.setAttribute('aria-invalid', String(Boolean(mensaje))));
      return;
    }
    const campo = campos[nombre];
    if (!campo) return;
    if (mensaje) campo.setAttribute('aria-invalid', 'true');
    else campo.removeAttribute('aria-invalid');
  }

  function validarNombre() {
    const valor = campos.nombre.value.trim();
    const mensaje = valor.length >= 3 ? null : 'Escribe tu nombre.';
    mostrarError('nombre', mensaje);
    return mensaje === null;
  }

  function validarCelular() {
    const crudo = campos.celular.value.trim();
    if (!crudo) {
      mostrarError('celular', 'Escribe tu celular.');
      return false;
    }
    const { valido } = normalizarCelular(crudo);
    mostrarError('celular', valido ? null : 'Escribe un celular válido: 10 dígitos que empiecen por 3.');
    return valido;
  }

  function validarDireccion() {
    const valor = campos.direccion.value.trim();
    const mensaje = valor.length >= 5 ? null : 'Escribe la dirección.';
    mostrarError('direccion', mensaje);
    return mensaje === null;
  }

  function validarCiudad() {
    if (obtenerZona() !== 'nacional') return true;
    const valor = campos.ciudad.value.trim();
    const mensaje = valor ? null : 'Escribe la ciudad.';
    mostrarError('ciudad', mensaje);
    return mensaje === null;
  }

  function validarPago() {
    const elegido = pagoInputs.some((i) => i.checked);
    mostrarError('pago', elegido ? null : 'Elige un método de pago.');
    return elegido;
  }

  function validarAutorizacion() {
    const marcado = campos.autorizacion.checked;
    mostrarError('autorizacion', marcado ? null : 'Debes aceptar el tratamiento de datos para enviar tu pedido.');
    return marcado;
  }

  const VALIDADORES = {
    nombre: validarNombre,
    celular: validarCelular,
    direccion: validarDireccion,
    ciudad: validarCiudad,
    pago: validarPago,
    autorizacion: validarAutorizacion,
  };

  function validarTodo() {
    const resultados = {
      nombre: validarNombre(),
      celular: validarCelular(),
      direccion: validarDireccion(),
      ciudad: validarCiudad(),
      pago: validarPago(),
      autorizacion: validarAutorizacion(),
    };
    const valido = Object.values(resultados).every(Boolean);
    errorGeneral.hidden = valido;
    if (!valido) {
      const primerInvalido = Object.keys(resultados).find((clave) => !resultados[clave]);
      const elementoAEnfocar = primerInvalido === 'pago' ? pagoInputs[0] : campos[primerInvalido];
      elementoAEnfocar?.focus();
    }
    return valido;
  }

  // Validar al salir del campo y al escribir (los errores desaparecen al corregir).
  for (const [nombre, elemento] of Object.entries(campos)) {
    if (!elemento) continue;
    elemento.addEventListener('blur', () => VALIDADORES[nombre]?.());
    elemento.addEventListener('input', () => {
      if (elemento.getAttribute('aria-invalid') === 'true') VALIDADORES[nombre]?.();
    });
  }
  pagoInputs.forEach((input) => input.addEventListener('change', validarPago));

  // --- Envío del pedido (CK-05) ---

  function confirmarPedido() {
    if (trampa.value) {
      // Campo trampa lleno: se finge éxito sin tocar el webhook ni abrir WhatsApp.
      const carrito = cargarCarrito();
      guardarCarrito(crearCarritoVacio());
      document.dispatchEvent(new CustomEvent('eg:cart-changed'));
      guardarEstadoEnviado({
        pedidoId: generarPedidoId(),
        primerNombre: campos.nombre.value.trim().split(' ')[0] || 'cliente',
        urlWhatsApp: '',
      });
      window.location.reload();
      return;
    }

    // RN-07b: no se finaliza con combos a los que les faltan envases.
    const pendientes = obtenerResultado().combosIncompletos;
    if (pendientes.length > 0) {
      window.location.assign(urlCompletarCombo(pendientes[0]));
      return;
    }
    if (!validarTodo()) return;

    botonConfirmar.disabled = true;
    if (botonConfirmarFijo) botonConfirmarFijo.disabled = true;

    const { digitos, valido, e164 } = normalizarCelular(campos.celular.value);
    const zona = obtenerZona();
    const estado = {
      carrito: cargarCarrito(),
      zona,
      cliente: { nombre: campos.nombre.value.trim(), celular: digitos },
      celularE164: valido ? e164 : '',
      envio: {
        ciudad: zona === 'bogota' ? CIUDAD_BOGOTA : campos.ciudad.value.trim(),
        direccion: campos.direccion.value.trim(),
      },
      pago: { metodo: pagoInputs.find((i) => i.checked)?.value ?? '' },
      consentimiento: { datos: campos.autorizacion.checked },
      origen: obtenerOrigen(),
    };

    const pedido = construirPedido(estado, datos);
    enviarAWebhook(datos.config.webhookUrl, pedido);

    const mensaje = construirMensajeWhatsApp(pedido);
    const urlWhatsApp = construirURLWhatsApp(datos.config.whatsapp.pedidos, mensaje);
    abrirWhatsApp(urlWhatsApp);

    guardarEstadoEnviado({
      pedidoId: pedido.pedidoId,
      primerNombre: estado.cliente.nombre.split(' ')[0] || '',
      urlWhatsApp,
    });

    guardarCarrito(crearCarritoVacio());
    document.dispatchEvent(new CustomEvent('eg:cart-changed'));

    window.location.reload();
  }

  botonConfirmar.addEventListener('click', confirmarPedido);
  botonConfirmarFijo?.addEventListener('click', confirmarPedido);
  raiz.querySelector('[data-editar-carrito]')?.addEventListener('click', () => carritoDesplegable?.abrir());

  document.addEventListener('eg:cart-changed', renderizarTodo);
  // El destino también se cambia desde el carrito desplegable: el checkout debe seguirlo.
  document.addEventListener('eg:zone-changed', renderizarTodo);
  renderizarTodo();

  if (typeof IntersectionObserver !== 'undefined' && barraFija) {
    const observador = new IntersectionObserver(([entrada]) => { barraFija.hidden = entrada.isIntersecting; }, { threshold: 0 });
    observador.observe(botonConfirmar);
  }
}

iniciarCheckout();

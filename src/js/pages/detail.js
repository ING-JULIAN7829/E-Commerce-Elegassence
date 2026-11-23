// Página Detalle (06-detalle.md): interacción de tamaño/envase/cantidad/agregar (DE-03),
// galería (DE-01) y barra fija móvil (DE-04). El contenido (notas, descripción,
// relacionados, SEO) ya lo pintó el build; este script solo agrega interactividad.
import { cargarConfig } from '../core/config.js';
import { agregarLineaPerfume, cargarCarrito, guardarCarrito } from '../core/cart.js';
import { formatearPesos, textoAvisoDescuento } from '../core/format.js';
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { mostrarToast } from '../ui/toast.js';
import { iniciarTracking } from '../integrations/tracking.js';

const CANTIDAD_MIN = 1;
const CANTIDAD_MAX = 10;

function iniciarGaleria(raiz) {
  const principal = raiz.querySelector('[data-galeria-principal]');
  const miniaturas = [...raiz.querySelectorAll('[data-miniatura]')];
  if (!principal || miniaturas.length === 0) return { mostrarEnvase() {}, restaurar() {} };

  function mostrarMiniatura(boton) {
    miniaturas.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
    principal.classList.remove('detalle-galeria__principal--envase');
    principal.textContent = '';
    principal.append(boton.querySelector('.ph').cloneNode(true));
  }

  miniaturas.forEach((boton) => boton.addEventListener('click', () => mostrarMiniatura(boton)));

  return {
    // Muestra en la foto grande la imagen del envase elegido (sin marcar ninguna miniatura).
    mostrarEnvase(foto) {
      if (!foto) return;
      miniaturas.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      principal.classList.add('detalle-galeria__principal--envase');
      principal.textContent = '';
      principal.append(foto.cloneNode(true));
    },
    // Vuelve a la foto del perfume (la miniatura 1) al cambiar de tamaño.
    restaurar() {
      mostrarMiniatura(miniaturas[0]);
    },
  };
}

function iniciarCantidad(raiz) {
  const valor = raiz.querySelector('[data-cantidad-valor]');
  const menos = raiz.querySelector('[data-cantidad-menos]');
  const mas = raiz.querySelector('[data-cantidad-mas]');
  if (!valor) return { obtener: () => 1 };
  let cantidad = CANTIDAD_MIN;
  function pintar() {
    valor.textContent = String(cantidad);
    menos.disabled = cantidad <= CANTIDAD_MIN;
    mas.disabled = cantidad >= CANTIDAD_MAX;
  }
  menos?.addEventListener('click', () => {
    cantidad = Math.max(CANTIDAD_MIN, cantidad - 1);
    pintar();
  });
  mas?.addEventListener('click', () => {
    cantidad = Math.min(CANTIDAD_MAX, cantidad + 1);
    pintar();
  });
  pintar();
  return { obtener: () => cantidad };
}

function iniciarTamanoYEnvase(raiz, perfume, config, galeria) {
  const botonesTamano = [...raiz.querySelectorAll('.detalle-tamano')];
  const secciones = [...raiz.querySelectorAll('[data-tamano-contenido]')];
  const precioActual = raiz.querySelector('[data-precio-actual]');
  const precioRegularActual = raiz.querySelector('[data-precio-regular-actual]');
  const precioRegularSr = raiz.querySelector('[data-precio-regular-sr]');
  const botonWhatsapp = raiz.querySelector('[data-whatsapp-boton]');

  let tamanoElegido = 30;

  function seccionDe(tamano) {
    return secciones.find((s) => s.dataset.tamanoContenido === String(tamano));
  }

  function envaseElegidoEnSeccion(seccion) {
    if (!seccion) return null;
    if (seccion.dataset.envaseUnico) return seccion.dataset.envaseUnico;
    const marcado = seccion.querySelector('.detalle-envase[aria-checked="true"]');
    return marcado?.dataset.envaseId ?? seccion.querySelector('.detalle-envase')?.dataset.envaseId ?? null;
  }

  function actualizarWhatsapp() {
    if (!botonWhatsapp) return;
    const texto = `Hola, quiero preguntar por ${perfume.nombre} (${tamanoElegido} ml).`;
    botonWhatsapp.href = `https://wa.me/${config.whatsapp.pedidos}?text=${encodeURIComponent(texto)}`;
  }

  function seleccionarTamano(tamano) {
    tamanoElegido = tamano;
    const boton = botonesTamano.find((b) => Number(b.dataset.tamano) === tamano);
    botonesTamano.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
    secciones.forEach((s) => {
      s.hidden = s.dataset.tamanoContenido !== String(tamano);
    });
    if (boton) {
      precioActual.textContent = formatearPesos(Number(boton.dataset.precioDescuento));
      const regular = formatearPesos(Number(boton.dataset.precioRegular));
      precioRegularActual.textContent = regular;
      if (precioRegularSr) precioRegularSr.textContent = `Precio regular ${regular}`;
    }
    actualizarWhatsapp();
  }

  botonesTamano.forEach((boton) => {
    boton.addEventListener('click', () => {
      seleccionarTamano(Number(boton.dataset.tamano));
      galeria.restaurar();
    });
  });

  secciones.forEach((seccion) => {
    seccion.querySelectorAll('.detalle-envase').forEach((envaseBtn) => {
      envaseBtn.addEventListener('click', () => {
        seccion.querySelectorAll('.detalle-envase').forEach((b) => b.setAttribute('aria-checked', String(b === envaseBtn)));
        galeria.mostrarEnvase(envaseBtn.querySelector('.detalle-envase__foto'));
      });
    });
  });

  const paramTamano = Number(new URLSearchParams(window.location.search).get('tamano'));
  seleccionarTamano([30, 50, 100].includes(paramTamano) ? paramTamano : 30);

  return {
    obtenerTamano: () => tamanoElegido,
    obtenerEnvase: () => envaseElegidoEnSeccion(seccionDe(tamanoElegido)),
  };
}

function iniciarBarraFija(raiz) {
  const original = raiz.querySelector('[data-agregar-carrito]');
  const barra = raiz.querySelector('[data-barra-fija]');
  if (!original || !barra || typeof IntersectionObserver === 'undefined') return;
  const observador = new IntersectionObserver(
    ([entrada]) => {
      barra.hidden = entrada.isIntersecting;
    },
    { threshold: 0 }
  );
  observador.observe(original);
}

export function iniciarDetalle(raiz = document) {
  iniciarTracking();
  iniciarBanner(raiz);
  iniciarEncabezado(raiz);
  iniciarCarritoDesplegable(raiz);

  const datosPerfume = raiz.querySelector('[data-precio-actual]');
  if (!datosPerfume) return;

  const galeria = iniciarGaleria(raiz);
  const cantidadCtrl = iniciarCantidad(raiz);

  const nombrePerfume = raiz.querySelector('.detalle-info__nombre')?.textContent ?? '';
  const perfumeIdMatch = window.location.pathname.match(/\/perfume\/([^/]+)\//);
  const perfumeId = perfumeIdMatch ? perfumeIdMatch[1] : '';

  cargarConfig().then((config) => {
    const avisoEl = raiz.querySelector('[data-aviso-descuento]');
    if (avisoEl) avisoEl.textContent = textoAvisoDescuento(config);

    const seleccion = iniciarTamanoYEnvase(raiz, { nombre: nombrePerfume, id: perfumeId }, config, galeria);

    function agregarAlCarrito() {
      const envaseId = seleccion.obtenerEnvase();
      if (!envaseId) return;
      const actualizado = agregarLineaPerfume(
        cargarCarrito(),
        { perfumeId, tamano: seleccion.obtenerTamano(), envaseId, cantidad: cantidadCtrl.obtener() },
        config.carrito?.maxCantidadPorLinea ?? 10
      );
      guardarCarrito(actualizado);
      document.dispatchEvent(new CustomEvent('eg:cart-changed'));
      mostrarToast('Agregado al carrito');
    }

    raiz.querySelector('[data-agregar-carrito]')?.addEventListener('click', agregarAlCarrito);
    raiz.querySelector('[data-agregar-carrito-fijo]')?.addEventListener('click', agregarAlCarrito);

    iniciarBarraFija(raiz);
  });
}

iniciarDetalle();

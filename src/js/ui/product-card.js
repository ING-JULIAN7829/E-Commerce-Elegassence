// CG-07 · Tarjeta de perfume (Inicio, Catálogo, relacionados de Detalle).
import { crearImagen, rutaBase } from '../core/imagen.js';
import { formatearPesos, nombreInspirado, imagenesDePerfume, PREFIJO_INSPIRACION } from '../core/format.js';
import { agregarLineaPerfume, cargarCarrito, guardarCarrito } from '../core/cart.js';
import { mostrarToast } from './toast.js';

const TAMANOS = [30, 50, 100];
const ETIQUETA_GENERO = { masculina: 'Fragancia masculina', femenina: 'Fragancia femenina', unisex: 'Fragancia unisex' };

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

function envaseIncluido(envasesPorTamano, tamano) {
  return (envasesPorTamano[String(tamano)] ?? []).find((envase) => envase.incluido);
}

function urlDetalle(perfume) {
  return `/perfume/${perfume.id}/`;
}

/**
 * Crea la tarjeta de un perfume (CG-07).
 * @param {object} perfume Registro de perfumes.json.
 * @param {{precios: any}} config config.json (para los precios por tamaño).
 * @param {Record<string, any[]>} envases envases.json.
 * @param {{modo?: 'completo'|'desde'}} [opciones]
 */
export function crearTarjetaPerfume(perfume, config, envases, { modo = 'completo', eager = false } = {}) {
  const enlaceImagen = crear('a', { className: 'tarjeta-perfume__imagen foto-producto foto-producto--tarjeta', href: urlDetalle(perfume), 'aria-label': `${nombreInspirado(perfume.nombre)}, ver detalle` }, [
    crearImagen({ ruta: imagenesDePerfume(perfume, config)[0], width: 600, height: 750, clase: 'tarjeta-perfume__foto', cargar: eager ? 'eager' : 'lazy' }),
  ]);

  const cuerpo = crear('div', { className: 'tarjeta-perfume__cuerpo' }, [
    crear('span', { className: 'tarjeta-perfume__categoria', texto: ETIQUETA_GENERO[perfume.genero] ?? '' }),
    crear('h2', { className: 'tarjeta-perfume__nombre' }, [
      crear('a', { href: urlDetalle(perfume) }, [
        crear('span', { className: 'tarjeta-perfume__prefijo', texto: PREFIJO_INSPIRACION }),
        document.createTextNode(` ${perfume.nombre}`),
      ]),
    ]),
  ]);

  if (perfume.disponible === false) {
    cuerpo.append(crear('span', { className: 'tarjeta-perfume__agotado', texto: 'Agotado' }));
    return crear('article', { className: 'tarjeta-perfume' }, [enlaceImagen, cuerpo]);
  }

  if (modo === 'desde') {
    const { descuento, regular } = config.precios['30'];
    cuerpo.append(crear('div', { className: 'tarjeta-perfume__precios' }, renderizarPrecios(descuento, regular, 'Desde ')));
    return crear('article', { className: 'tarjeta-perfume' }, [enlaceImagen, cuerpo]);
  }

  let tamanoElegido = 30;
  const precios = crear('div', { className: 'tarjeta-perfume__precios' });
  const grupoTamanos = crear('div', { className: 'tarjeta-perfume__tamanos', role: 'group', 'aria-label': `Tamaño de ${perfume.nombre}` });

  function pintarPrecio() {
    precios.textContent = '';
    const { descuento, regular } = config.precios[String(tamanoElegido)];
    precios.append(...renderizarPrecios(descuento, regular));
  }

  for (const tamano of TAMANOS) {
    const chip = crear('button', { type: 'button', className: 'tarjeta-perfume__tamano', texto: `${tamano} ml` });
    chip.setAttribute('aria-pressed', String(tamano === tamanoElegido));
    chip.addEventListener('click', () => {
      tamanoElegido = tamano;
      grupoTamanos.querySelectorAll('.tarjeta-perfume__tamano').forEach((boton) => {
        boton.setAttribute('aria-pressed', String(boton === chip));
      });
      pintarPrecio();
    });
    grupoTamanos.append(chip);
  }
  pintarPrecio();

  cuerpo.append(grupoTamanos, precios);

  const botonAgregar = crear('button', { type: 'button', className: 'tarjeta-perfume__agregar', texto: 'Agregar al carrito' });
  botonAgregar.addEventListener('click', () => {
    const envase = envaseIncluido(envases, tamanoElegido);
    if (!envase) return;
    const actualizado = agregarLineaPerfume(
      cargarCarrito(),
      { perfumeId: perfume.id, tamano: tamanoElegido, envaseId: envase.id, cantidad: 1 },
      config.carrito?.maxCantidadPorLinea ?? 10
    );
    guardarCarrito(actualizado);
    document.dispatchEvent(new CustomEvent('eg:cart-changed'));
    mostrarToast('Agregado al carrito', {
      miniatura: { src: `/${rutaBase(imagenesDePerfume(perfume, config)[0])}.jpg`, alt: nombreInspirado(perfume.nombre) },
      verCarrito: true,
    });
  });

  return crear('article', { className: 'tarjeta-perfume' }, [enlaceImagen, cuerpo, botonAgregar]);
}

// Precio con descuento + tachado accesible (00-constitucion.md §5, QA-04: "Precio regular $35.000").
function renderizarPrecios(descuento, regular, prefijo = '') {
  return [
    crear('span', { className: 'tarjeta-perfume__precio', texto: `${prefijo}${formatearPesos(descuento)}` }),
    crear('s', { className: 'tarjeta-perfume__precio-regular', 'aria-hidden': 'true', texto: formatearPesos(regular) }),
    crear('span', { className: 'sr-solo', texto: `Precio regular ${formatearPesos(regular)}` }),
  ];
}

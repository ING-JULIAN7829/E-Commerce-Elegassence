// M09 · Foto del envase elegido en el carrito y en el resumen del checkout.
import { crearImagen } from '../core/imagen.js';
import { formatearPesos, nombreInspirado } from '../core/format.js';

/** Miniatura del envase dentro de `.foto-producto` (texto alternativo: "Envase {nombre} de {tamaño} ml"). */
export function crearMiniaturaEnvase({ imagen, nombre, tamano, ancho, alto }, px = 56, clase = '') {
  const marco = document.createElement('span');
  marco.className = `foto-producto foto-producto--mini ${clase}`.trim();
  marco.style.width = `${px}px`;
  marco.style.flex = `0 0 ${px}px`;
  if (imagen) {
    marco.append(crearImagen({ ruta: imagen, alt: `Envase ${nombre} de ${tamano} ml`, width: ancho ?? px, height: alto ?? px, sizes: `${px}px` }));
  } else {
    marco.classList.add('ph');
    marco.setAttribute('aria-hidden', 'true');
  }
  return marco;
}

/** Sublista de las fragancias de un combo: miniatura del envase, nombre, "{tamaño} · Envase {nombre}" y "+$X". */
export function crearSublistaFragancias(fragancias, { clase = 'sublista-combo', px = 40 } = {}) {
  const lista = document.createElement('ul');
  lista.className = clase;
  for (const f of fragancias) {
    const item = document.createElement('li');
    item.className = `${clase}__item`;
    const texto = document.createElement('span');
    texto.className = `${clase}__texto`;
    const nombre = document.createElement('span');
    nombre.className = `${clase}__nombre`;
    nombre.textContent = nombreInspirado(f.nombre);
    const detalle = document.createElement('span');
    detalle.className = `${clase}__detalle`;
    detalle.textContent = `${f.tamano} ml · Envase ${f.envaseNombre}${f.sobrecosto > 0 ? ` · +${formatearPesos(f.sobrecosto)}` : ''}`;
    texto.append(nombre, detalle);
    item.append(crearMiniaturaEnvase({ imagen: f.envaseImagen, nombre: f.envaseNombre, tamano: f.tamano, ancho: f.envaseAncho, alto: f.envaseAlto }, px), texto);
    lista.append(item);
  }
  return lista;
}

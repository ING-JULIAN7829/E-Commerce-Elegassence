// M04 · Skeleton y carga diferida.
// 1) Cada `.foto-producto` muestra un brillo animado hasta que su <img> dispara `load`; entonces recibe
//    `.cargada` (el brillo desaparece y la imagen entra con fundido). Si la imagen ya estaba en caché
//    (`img.complete`), se marca sin esperar. Sin JS la foto se ve igual: el skeleton es solo el fondo.
// 2) `renderAlLlegar` arma una sección bajo el pliegue (con JS) solo cuando se acerca al viewport (200 px),
//    y mientras tanto muestra skeletons del mismo tamaño que las tarjetas reales.

function marcar(foto) {
  if (foto.classList.contains('cargada') || foto.dataset.skeletonListo) return;
  foto.dataset.skeletonListo = '1';
  const img = foto.querySelector('img');
  if (!img) return foto.classList.add('cargada'); // marcador sin imagen: sin brillo
  const listo = () => foto.classList.add('cargada');
  if (img.complete) return listo();
  img.addEventListener('load', listo, { once: true });
  img.addEventListener('error', listo, { once: true }); // si falla, no se queda el brillo para siempre
}

function revisar(nodo) {
  if (nodo.nodeType !== 1) return;
  if (nodo.matches('.foto-producto')) marcar(nodo);
  nodo.querySelectorAll('.foto-producto').forEach(marcar);
}

export function iniciarSkeleton() {
  if (iniciarSkeleton.hecho) return;
  iniciarSkeleton.hecho = true;
  revisar(document.body);
  // La galería del detalle reemplaza su <picture> al cambiar de foto: se vuelve a marcar.
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      c.addedNodes.forEach(revisar);
      const objetivo = c.target;
      if (c.type === 'childList' && objetivo.classList?.contains('foto-producto')) {
        objetivo.classList.remove('cargada');
        delete objetivo.dataset.skeletonListo;
        marcar(objetivo);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

export function crearSkeletonPerfume() {
  const tarjeta = document.createElement('article');
  tarjeta.className = 'tarjeta-perfume tarjeta-perfume--esqueleto';
  tarjeta.setAttribute('aria-hidden', 'true');
  tarjeta.innerHTML = '<div class="foto-producto foto-producto--tarjeta tarjeta-perfume__imagen"></div><div class="tarjeta-perfume__cuerpo"></div>';
  return tarjeta;
}

export function crearSkeletonCombo() {
  const tarjeta = document.createElement('article');
  tarjeta.className = 'combo-tarjeta combo-tarjeta--esqueleto';
  tarjeta.setAttribute('aria-hidden', 'true');
  tarjeta.innerHTML = '<div class="foto-producto combo-tarjeta__imagen"></div><div class="combo-tarjeta__cuerpo"></div>';
  return tarjeta;
}

/**
 * Pinta `cantidad` skeletons en `contenedor` y, al acercarse a 200 px del viewport, los reemplaza
 * llamando a `render()`. Devuelve una función para forzar el render (p. ej. si la persona interactúa antes).
 */
export function renderAlLlegar(contenedor, render, { cantidad = 4, crearSkeleton = crearSkeletonPerfume } = {}) {
  let hecho = false;
  let observador = null;
  const ir = () => {
    if (hecho) return;
    hecho = true;
    observador?.disconnect();
    contenedor.textContent = '';
    render();
  };
  if (!('IntersectionObserver' in window)) {
    ir();
    return ir;
  }
  contenedor.replaceChildren(...Array.from({ length: cantidad }, crearSkeleton));
  observador = new IntersectionObserver((entradas) => entradas.some((e) => e.isIntersecting) && ir(), {
    rootMargin: '200px 0px',
  });
  observador.observe(contenedor);
  return ir;
}

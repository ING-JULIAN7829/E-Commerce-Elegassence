// CG-05 · Toast: mensaje breve de 3 s, `role="status"`. Un solo toast activo a la vez.
const DURACION_MS = 3000;
let temporizadorActivo = null;
let elementoToast = null;

function obtenerElemento() {
  if (elementoToast) return elementoToast;
  elementoToast = document.createElement('p');
  elementoToast.className = 'toast';
  elementoToast.setAttribute('role', 'status');
  document.body.append(elementoToast);
  return elementoToast;
}

/** Muestra `mensaje` por 3 segundos (CG-05). Reemplaza cualquier toast visible. */
export function mostrarToast(mensaje) {
  const el = obtenerElemento();
  el.textContent = mensaje;
  el.classList.add('toast--visible');
  clearTimeout(temporizadorActivo);
  temporizadorActivo = setTimeout(() => {
    el.classList.remove('toast--visible');
  }, DURACION_MS);
}

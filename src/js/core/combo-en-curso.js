// Combo en armado, guardado 7 días en localStorage. Lo comparten el armador (combos.js) y el detalle
// de perfume cuando se llega desde el armador (detail.js). Todo acceso va con try/catch: si falla el
// almacenamiento, todo sigue funcionando sin guardar.
export const CLAVE_EN_CURSO = 'elegassence.comboEnCurso';
const VIGENCIA_MS = 7 * 24 * 60 * 60 * 1000;

export function borrarEnCurso() {
  try {
    localStorage.removeItem(CLAVE_EN_CURSO);
  } catch {
    /* nada */
  }
}

export function leerEnCurso() {
  try {
    const crudo = localStorage.getItem(CLAVE_EN_CURSO);
    if (!crudo) return null;
    const dato = JSON.parse(crudo);
    if (!dato || typeof dato.comboId !== 'string' || !Array.isArray(dato.espacios)) return null;
    if (!Number.isFinite(dato.guardadoEn) || Date.now() - dato.guardadoEn > VIGENCIA_MS) {
      borrarEnCurso(); // venció (7 días): se arranca de cero
      return null;
    }
    return dato;
  } catch {
    return null;
  }
}

export function guardarEnCurso(dato) {
  try {
    localStorage.setItem(CLAVE_EN_CURSO, JSON.stringify({ ...dato, guardadoEn: Date.now() }));
  } catch {
    /* sin almacenamiento: el armador sigue funcionando */
  }
}

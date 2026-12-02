// Filtro, búsqueda, orden, paginación y estado en la URL del catálogo (05-catalogo.md).
// Funciones puras sobre el arreglo de perfumes ya cargado en memoria (CA-08); sin DOM.

import { coincide } from './busqueda.js';

export const AROMAS_VALIDOS = ['floral', 'amaderado', 'fresco', 'dulce', 'especiado'];
export const CATEGORIAS_VALIDAS = { todas: null, femeninas: 'femenina', masculinas: 'masculina', unisex: 'unisex' };
export const PERFUMES_POR_PAGINA = 12;
/** Por dispositivo: escritorio 9 (3 columnas × 3 filas); celular 6 (2 columnas × 3 filas). */
export const PERFUMES_POR_PAGINA_ESCRITORIO = 9;
export const PERFUMES_POR_PAGINA_CELULAR = 6;

// Mapa de vocales y letras acentuadas a su versión simple (español y francés: "Lancôme").
const MAPA_ACENTOS = {
  á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ñ: 'n', â: 'a', ê: 'e', î: 'i', ô: 'o', û: 'u',
  à: 'a', è: 'e', ì: 'i', ò: 'o', ù: 'u', ã: 'a', õ: 'o', ç: 'c',
  Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ü: 'U', Ñ: 'N', Â: 'A', Ê: 'E', Î: 'I', Ô: 'O', Û: 'U',
  À: 'A', È: 'E', Ì: 'I', Ò: 'O', Ù: 'U', Ã: 'A', Õ: 'O', Ç: 'C',
};
const PATRON_ACENTOS = new RegExp(`[${Object.keys(MAPA_ACENTOS).join('')}]`, 'g');

/** Quita tildes y diacríticos (para comparar "lancome" con "Lancôme"). */
export function quitarAcentos(texto) {
  return String(texto).replace(PATRON_ACENTOS, (caracter) => MAPA_ACENTOS[caracter] ?? caracter);
}

/** Coincide con nombre, casa o notas, sin distinguir mayúsculas ni tildes (CA-02). Usa la búsqueda compartida (M05). */
export function coincideBusqueda(perfume, termino) {
  return coincide(perfume, termino);
}

/**
 * Un perfume aparece si cumple la categoría **y** (si hay aromas marcados) tiene al menos uno
 * de ellos **y** coincide con la búsqueda (CA-01).
 */
export function filtrarCatalogo(perfumes, { categoria = 'todas', aromas = [], busqueda = '' } = {}) {
  const generoEsperado = CATEGORIAS_VALIDAS[categoria] ?? null;
  return perfumes.filter((perfume) => {
    if (generoEsperado && perfume.genero !== generoEsperado) return false;
    if (aromas.length > 0 && !aromas.some((aroma) => perfume.aromas.includes(aroma))) return false;
    if (!coincideBusqueda(perfume, busqueda)) return false;
    return true;
  });
}

/** Orden por `orden` ascendente (CA-03). */
export function ordenarCatalogo(perfumes) {
  return [...perfumes].sort((a, b) => a.orden - b.orden);
}

/** 12 por página; la página fuera de rango se ajusta al límite válido más cercano (CA-03). */
export function paginar(lista, pagina = 1, porPagina = PERFUMES_POR_PAGINA) {
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina));
  const paginaValida = Math.min(Math.max(1, Math.trunc(pagina) || 1), totalPaginas);
  const inicio = (paginaValida - 1) * porPagina;
  return {
    items: lista.slice(inicio, inicio + porPagina),
    pagina: paginaValida,
    totalPaginas,
    total: lista.length,
    porPagina,
  };
}

/** Aplica filtro + orden + paginación en un solo paso, para usar directo desde la página. */
export function obtenerPaginaCatalogo(perfumes, estado, porPagina = PERFUMES_POR_PAGINA) {
  const filtrados = ordenarCatalogo(filtrarCatalogo(perfumes, estado));
  return paginar(filtrados, estado.pagina ?? 1, porPagina);
}

/**
 * Estado del catálogo desde `URLSearchParams` (CA-04): parámetros inválidos se ignoran.
 * Ejemplo: `?categoria=femeninas&aroma=dulce,floral&q=yara&pagina=2`.
 */
export function leerEstadoDesdeURL(searchParams) {
  const categoriaCruda = searchParams.get('categoria');
  const categoria = categoriaCruda && categoriaCruda in CATEGORIAS_VALIDAS ? categoriaCruda : 'todas';

  const aromas = (searchParams.get('aroma') ?? '')
    .split(',')
    .map((aroma) => aroma.trim())
    .filter((aroma) => AROMAS_VALIDOS.includes(aroma));

  const busqueda = searchParams.get('q') ?? '';

  const paginaCruda = Number.parseInt(searchParams.get('pagina') ?? '1', 10);
  const pagina = Number.isInteger(paginaCruda) && paginaCruda > 0 ? paginaCruda : 1;

  return { categoria, aromas, busqueda, pagina };
}

/** Convierte el estado del catálogo a `URLSearchParams`, omitiendo los valores por defecto. */
export function estadoAParametros({ categoria = 'todas', aromas = [], busqueda = '', pagina = 1 } = {}) {
  const params = new URLSearchParams();
  if (categoria && categoria !== 'todas') params.set('categoria', categoria);
  if (aromas.length > 0) params.set('aroma', aromas.join(','));
  if (busqueda) params.set('q', busqueda);
  if (pagina > 1) params.set('pagina', String(pagina));
  return params;
}

/**
 * Relacionados de un perfume (DE-02): puntaje = aromas compartidos + 1 si es la misma
 * categoría; excluye el propio perfume; desempate por `orden` (selección determinista).
 */
export function obtenerRelacionados(perfumes, perfumeId, cantidad = 4) {
  const actual = perfumes.find((p) => p.id === perfumeId);
  if (!actual) return [];
  const puntuados = perfumes
    .filter((p) => p.id !== perfumeId)
    .map((perfume) => {
      const aromasCompartidos = perfume.aromas.filter((aroma) => actual.aromas.includes(aroma)).length;
      const mismaCategoria = perfume.genero === actual.genero ? 1 : 0;
      return { perfume, puntaje: aromasCompartidos + mismaCategoria };
    });
  puntuados.sort((a, b) => b.puntaje - a.puntaje || a.perfume.orden - b.perfume.orden);
  return puntuados.slice(0, cantidad).map((x) => x.perfume);
}

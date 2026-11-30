// Notas olfativas (M06): partir el texto de cada nivel en notas sueltas, asignarles una familia
// (mapa en data/notas.json) y dibujar su ícono. Funciones puras, sin DOM: las usa el build.

const SVG = (contenido) =>
  `<svg class="nota-chip__icono" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${contenido}</svg>`;

/** 10 íconos monocromos (currentColor, 20 px), uno por familia. */
export const ICONOS_FAMILIA = {
  citrico: SVG('<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3 6.3 17.7"/>'),
  floral: SVG('<circle cx="12" cy="6.5" r="3"/><circle cx="17.2" cy="10.4" r="3"/><circle cx="15.2" cy="16.6" r="3"/><circle cx="8.8" cy="16.6" r="3"/><circle cx="6.8" cy="10.4" r="3"/><circle cx="12" cy="12" r="1.4"/>'),
  frutal: SVG('<path d="M12 8.5C9 6.5 4 8 4 13.2 4 17.5 7 21 10 21c1 0 1.3-.5 2-.5s1 .5 2 .5c3 0 6-3.5 6-7.8 0-5.2-5-6.7-8-4.7z"/><path d="M12 8.5c0-2.5 1-4.5 3.5-5.5"/>'),
  dulce: SVG('<path d="M5 20C3.5 12 8.5 5 19 4c.5 9-5 15-14 16z"/><path d="M5 20 3 22M9 15c2-1.5 4-4 6-6.5"/>'),
  amaderado: SVG('<path d="M12 21V6"/><path d="M12 15l-5-4.5M12 11.5 17 7M12 18l-3.5-3M12 8.5 15 5.5"/><path d="M12 6V3"/>'),
  especiado: SVG('<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/><circle cx="12" cy="12" r="2"/>'),
  ambar: SVG('<path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M5 7l7 4 7-4M12 11v10"/>'),
  almizclado: SVG('<path d="M12 3l8 9-8 9-8-9z"/><path d="M4 12h16M12 3l3 9-3 9-3-9z"/>'),
  aromatico: SVG('<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19 14 10"/>'),
  acuatico: SVG('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>'),
};

export const FAMILIA_POR_DEFECTO = 'aromatico';

/** "Pimienta negra, tabaco y piña." → ["Pimienta negra", "Tabaco", "Piña"]. */
export function parsearNotas(texto) {
  if (!texto) return [];
  return String(texto)
    .replace(/\.\s*$/, '')
    .split(/,\s*|\s+y\s+|\s+e\s+/)
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => n.charAt(0).toUpperCase() + n.slice(1));
}

/** Familia de una nota según el mapa; `null` si no está mapeada (el build avisa y usa "aromático"). */
export function familiaDeNota(nota, mapa) {
  return mapa[String(nota).toLowerCase()] ?? null;
}

/** Notas (de todos los perfumes) que no están en el mapa. */
export function notasSinMapear(perfumes, mapa) {
  const faltantes = new Set();
  for (const p of perfumes) {
    const textos = p.notasUnica ? [p.notasUnica] : [p.notas?.salida, p.notas?.corazon, p.notas?.fondo];
    for (const texto of textos) {
      for (const nota of parsearNotas(texto)) if (!familiaDeNota(nota, mapa)) faltantes.add(nota.toLowerCase());
    }
  }
  return [...faltantes].sort();
}

// Carga de src/data/*.json en el navegador, con caché en memoria (00-constitucion.md §4 regla 2).
// El resto del código nunca duplica estos números; los lee de aquí.
import { fijarVersionImagenes } from './imagen.js';
import { listaDeCombos } from './combos.js';
import { registrarDatosValidacion } from './cart.js';

const promesasPorRuta = new Map();

/** Carga un JSON de /data/ (o la ruta indicada) y cachea la promesa para no repetir la petición. */
export function cargarJSON(ruta) {
  if (!promesasPorRuta.has(ruta)) {
    promesasPorRuta.set(
      ruta,
      fetch(ruta).then((respuesta) => {
        if (!respuesta.ok) throw new Error(`No se pudo cargar ${ruta} (${respuesta.status})`);
        return respuesta.json();
      }).then((datos) => {
        if (ruta === RUTA_CONFIG) fijarVersionImagenes(datos.versionImagenes);
        return datos;
      })
    );
  }
  return promesasPorRuta.get(ruta);
}

export const RUTA_CONFIG = '/data/config.json';
export const RUTA_PERFUMES = '/data/perfumes.json';
export const RUTA_COMBOS = '/data/combos.json';
export const RUTA_ENVASES = '/data/envases.json';

export function cargarConfig() {
  return cargarJSON(RUTA_CONFIG);
}

export function cargarDatosTienda() {
  return Promise.all([cargarJSON(RUTA_PERFUMES), cargarJSON(RUTA_COMBOS), cargarJSON(RUTA_ENVASES), cargarConfig()]).then(
    ([perfumes, combosArchivo, envases, config]) => {
      const combos = listaDeCombos(combosArchivo);
      registrarDatosValidacion({ combos, perfumes, envases }); // el carrito valida con estos datos (M08)
      return { perfumes, combos, temporada: combosArchivo.temporada ?? null, reglaCombos: combosArchivo.regla ?? '', envases, config };
    }
  );
}

// Valida src/data/*.json contra las reglas de specs/02-datos.md.
// Uso: node scripts/validate-data.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { calcularAhorroCombo } from '../src/js/core/pricing.js';
import { listaDeCombos } from '../src/js/core/combos.js';

const AROMAS_VALIDOS = ['dulce', 'floral', 'amaderado', 'fresco', 'especiado'];
const ESPACIOS_VALIDOS = [30, 50, 100];
// Datos internos que nunca van en archivos públicos (M11).
const CLAVES_PRIVADAS = ['costo', 'costos', 'ganancia', 'ganancias', 'margen', 'utilidad'];

function buscarClavesPrivadas(valor, origen, ruta = '') {
  const errores = [];
  if (Array.isArray(valor)) valor.forEach((v, i) => errores.push(...buscarClavesPrivadas(v, origen, `${ruta}[${i}]`)));
  else if (valor && typeof valor === 'object') {
    for (const [clave, v] of Object.entries(valor)) {
      if (CLAVES_PRIVADAS.includes(clave.toLowerCase())) errores.push(`${origen}: el campo "${ruta}.${clave}" es un dato interno (costo/ganancia) y no puede ir en un archivo público.`);
      errores.push(...buscarClavesPrivadas(v, origen, `${ruta}.${clave}`));
    }
  }
  return errores;
}
const GENEROS_VALIDOS = ['masculina', 'femenina', 'unisex'];
const RAICES_PROHIBIDAS = [
  'replic',
  'réplic',
  'imitacion',
  'imitación',
  'copia',
  'generic',
  'genéric',
  'falso',
  'falsa',
  'clon',
];

// Exportada para que build.mjs (T9.5) la reuse al escanear el HTML generado: una sola
// lista de palabras prohibidas para datos y para páginas.
export function buscarPalabrasProhibidas(valor, origen) {
  const texto = (typeof valor === 'string' ? valor : JSON.stringify(valor)).toLowerCase();
  const regex = new RegExp(`\\b(${RAICES_PROHIBIDAS.join('|')})\\w*`, 'gi');
  const encontradas = new Set(texto.match(regex) ?? []);
  return [...encontradas].map((palabra) => `${origen}: contiene la palabra prohibida "${palabra}"`);
}

/**
 * Valida los 4 JSON de datos y devuelve errores (bloquean) y advertencias (no bloquean).
 * @param {{perfumes: any[], combos: any[], envases: Record<string, any[]>, config: any, politicaTexto?: string}} datos
 */
export function validarDatos({ perfumes, combos: combosCrudos, envases, config, politicaTexto }) {
  const combos = listaDeCombos(combosCrudos);
  const errores = [];
  const advertencias = [];

  // 1. Ids únicos y género válido. La cantidad de perfumes NO es fija: agregar o quitar uno
  // solo requiere editar perfumes.json (ver specs/AGREGAR-PERFUME.md).
  if (perfumes.length === 0) {
    errores.push('perfumes.json está vacío.');
  }
  const idsVistos = new Map();
  for (const p of perfumes) {
    idsVistos.set(p.id, (idsVistos.get(p.id) ?? 0) + 1);
  }
  for (const [id, veces] of idsVistos) {
    if (veces > 1) errores.push(`El id de perfume "${id}" está repetido (${veces} veces).`);
  }
  for (const p of perfumes) {
    if (!GENEROS_VALIDOS.includes(p.genero)) {
      errores.push(`El perfume "${p.id}" tiene un género inválido: "${p.genero}" (usa masculina, femenina o unisex).`);
    }
  }

  // 2. Aromas válidos
  for (const p of perfumes) {
    if (!Array.isArray(p.aromas) || p.aromas.length === 0) {
      errores.push(`El perfume "${p.id}" no tiene aromas.`);
      continue;
    }
    for (const aroma of p.aromas) {
      if (!AROMAS_VALIDOS.includes(aroma)) {
        errores.push(`El perfume "${p.id}" tiene un aroma inválido: "${aroma}".`);
      }
    }
  }

  // 3. Combos (M11): espacios válidos, `porSeparado` = suma de los precios con descuento de sus espacios
  // (leídos de config.precios), ahorro positivo, ids y slugs únicos y sin datos internos.
  const slugsVistos = new Map();
  const idsCombosVistos = new Set();
  for (const c of combos) {
    if (idsCombosVistos.has(c.id)) errores.push(`El id de combo "${c.id}" está repetido.`);
    idsCombosVistos.add(c.id);
    for (const slug of c.slugs ?? [c.id]) {
      if (slugsVistos.has(slug)) errores.push(`El slug "${slug}" se repite entre los combos "${slugsVistos.get(slug)}" y "${c.id}".`);
      slugsVistos.set(slug, c.id);
    }
    const espaciosValidos = c.espacios.every((espacio) => ESPACIOS_VALIDOS.includes(espacio));
    for (const espacio of c.espacios) {
      if (!ESPACIOS_VALIDOS.includes(espacio)) {
        errores.push(`El combo "${c.id}" tiene un espacio inválido: ${espacio}.`);
      }
    }
    if (espaciosValidos) {
      const { porSeparado, ahorro, sumaConDescuento } = calcularAhorroCombo(c, config);
      if (porSeparado !== sumaConDescuento) {
        errores.push(`El combo "${c.id}": porSeparado (${porSeparado}) no es igual a la suma de los precios con descuento de sus espacios (${sumaConDescuento}).`);
      }
      if (ahorro <= 0) {
        errores.push(`El combo "${c.id}" no ahorra: precio ${c.precio} >= por separado ${porSeparado}.`);
      }
    }
  }
  if (!Array.isArray(combosCrudos)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(combosCrudos.temporada?.hasta ?? '')) {
      errores.push('combos.json: temporada.hasta debe ser una fecha AAAA-MM-DD.');
    }
    errores.push(...buscarClavesPrivadas(combosCrudos, 'combos.json'));
  }

  // 4. Referencias de recomendados y combosInicio
  const idsPerfumes = new Set(perfumes.map((p) => p.id));
  const idsCombos = new Set(combos.map((c) => c.id));
  for (const [grupo, ids] of Object.entries(config.recomendados ?? {})) {
    for (const id of ids) {
      if (!idsPerfumes.has(id)) {
        errores.push(`config.recomendados.${grupo} referencia un perfume inexistente: "${id}".`);
      }
    }
  }
  for (const id of config.combosInicio ?? []) {
    if (!idsCombos.has(id)) {
      errores.push(`config.combosInicio referencia un combo inexistente: "${id}".`);
    }
  }

  // LE-01: el texto de la política debe contener la versión vigente (config.politicas.datosVersion).
  if (politicaTexto !== undefined) {
    const version = config.politicas?.datosVersion;
    if (!version) {
      errores.push('config.politicas.datosVersion no está definido.');
    } else if (!politicaTexto.includes(version)) {
      errores.push(`contenido/politica-de-datos.md no contiene la versión "${version}" de config.politicas.datosVersion.`);
    }
  }

  // 5. Palabras prohibidas en cualquier texto de los 4 archivos
  errores.push(...buscarPalabrasProhibidas(perfumes, 'perfumes.json'));
  errores.push(...buscarPalabrasProhibidas(combosCrudos, 'combos.json'));
  errores.push(...buscarPalabrasProhibidas(envases, 'envases.json'));
  errores.push(...buscarPalabrasProhibidas(config, 'config.json'));

  // 6. Perfumes no disponibles: advertencia si no están documentados en PENDIENTES.md
  const noDisponibles = perfumes.filter((p) => p.disponible === false);
  if (noDisponibles.length > 0) {
    advertencias.push(
      `Perfumes marcados como no disponibles: ${noDisponibles.map((p) => p.id).join(', ')}. Verifica que estén documentados en specs/PENDIENTES.md.`
    );
  }

  // Advertencias: provisional en precios o envases
  for (const [tamano, datos] of Object.entries(config.precios)) {
    if (datos.provisional) advertencias.push(`config.precios["${tamano}"] es provisional.`);
  }
  for (const [tamano, lista] of Object.entries(envases)) {
    for (const envase of lista) {
      if (envase.provisional) advertencias.push(`envases.json["${tamano}"]["${envase.id}"] es provisional.`);
    }
  }

  // Advertencia: perfumes sin imágenes
  const sinImagenes = perfumes.filter((p) => !Array.isArray(p.imagenes) || p.imagenes.length === 0);
  if (sinImagenes.length > 0) {
    advertencias.push(`${sinImagenes.length} perfume(s) sin imágenes reales (se pinta el marcador).`);
  }

  // Advertencia: webhookUrl vacío (modo simulación)
  if (!config.webhookUrl) {
    advertencias.push('config.webhookUrl está vacío: el checkout corre en modo simulación.');
  }

  return { errores, advertencias };
}

function cargarDatos(raizDatos) {
  const leer = (archivo) => JSON.parse(readFileSync(path.join(raizDatos, archivo), 'utf8'));
  return {
    perfumes: leer('perfumes.json'),
    combos: leer('combos.json'),
    envases: leer('envases.json'),
    config: leer('config.json'),
    politicaTexto: readFileSync(path.join(raizDatos, '..', 'contenido', 'politica-de-datos.md'), 'utf8'),
  };
}

function esModuloPrincipal() {
  const invocado = process.argv[1] ? path.resolve(process.argv[1]) : '';
  return fileURLToPath(import.meta.url) === invocado;
}

if (esModuloPrincipal()) {
  const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const raizDatos = path.join(raizProyecto, 'src', 'data');
  const datos = cargarDatos(raizDatos);
  const { errores, advertencias } = validarDatos(datos);

  for (const advertencia of advertencias) {
    console.warn(`⚠ ${advertencia}`);
  }
  for (const error of errores) {
    console.error(`✗ ${error}`);
  }

  if (errores.length > 0) {
    console.error(`\nValidación fallida: ${errores.length} error(es).`);
    process.exit(1);
  }
  console.log(`Validación OK (${advertencias.length} advertencia(s)).`);
}

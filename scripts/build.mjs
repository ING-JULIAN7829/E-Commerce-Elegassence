// Build mínimo del sitio (02-datos.md "Generación del sitio", T0.6).
// Uso: node scripts/build.mjs [--dev]
//
// Convención de parciales (decisión de T0.6, sin regla explícita en los specs,
// registrada en specs/PENDIENTES.md): en src/pages/*.html se insertan con
// comentarios `<!-- include:NOMBRE -->`, que se reemplazan por el contenido de
// templates/NOMBRE.html (sin la extensión en el comentario).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, cpSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validarDatos } from './validate-data.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(RAIZ, 'src');
const DIST = path.join(RAIZ, 'dist');
const PUERTO_DEV = 5173;

const DIRECTORIOS_ESTATICOS = ['css', 'js', 'data', 'img', 'fonts', 'videos'];
const INCLUDE_REGEX = /<!--\s*include:([a-z0-9-]+)\s*-->/gi;

function validarDatosOFallar() {
  const leer = (archivo) => JSON.parse(readFileSync(path.join(SRC, 'data', archivo), 'utf8'));
  const datos = {
    perfumes: leer('perfumes.json'),
    combos: leer('combos.json'),
    envases: leer('envases.json'),
    config: leer('config.json'),
  };
  const { errores, advertencias } = validarDatos(datos);
  for (const advertencia of advertencias) console.warn(`⚠ ${advertencia}`);
  if (errores.length > 0) {
    for (const error of errores) console.error(`✗ ${error}`);
    throw new Error(`Validación de datos falló con ${errores.length} error(es).`);
  }
  console.log(`✓ Datos válidos (${advertencias.length} advertencia(s)).`);
  return datos;
}

function limpiarDist() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
}

function copiarEstaticos() {
  for (const nombre of DIRECTORIOS_ESTATICOS) {
    const origen = path.join(SRC, nombre);
    if (!existsSync(origen)) continue;
    cpSync(origen, path.join(DIST, nombre), { recursive: true });
    console.log(`✓ Copiado src/${nombre} → dist/${nombre}`);
  }
}

function cargarParciales() {
  const dirTemplates = path.join(SRC, 'templates');
  const parciales = new Map();
  if (!existsSync(dirTemplates)) return parciales;
  for (const archivo of readdirSync(dirTemplates)) {
    if (!archivo.endsWith('.html')) continue;
    const nombre = path.basename(archivo, '.html');
    parciales.set(nombre, readFileSync(path.join(dirTemplates, archivo), 'utf8'));
  }
  return parciales;
}

const MAX_NIVELES_INCLUDE = 5;

// Admite parciales anidados (p. ej. header.html incluye banner.html): se repite hasta que
// no quedan marcadores o se llega al límite de niveles, para no crear un bucle infinito.
function insertarParciales(html, parciales) {
  let resultado = html;
  for (let nivel = 0; nivel < MAX_NIVELES_INCLUDE; nivel += 1) {
    INCLUDE_REGEX.lastIndex = 0;
    if (!INCLUDE_REGEX.test(resultado)) break;
    resultado = resultado.replace(INCLUDE_REGEX, (coincidencia, nombre) => {
      if (parciales.has(nombre)) return parciales.get(nombre);
      console.warn(`⚠ Parcial "${nombre}" no encontrado en src/templates/ (se deja un marcador).`);
      return `<!-- falta templates/${nombre}.html -->`;
    });
  }
  return resultado;
}

function rutaSalida(nombreArchivo) {
  const base = path.basename(nombreArchivo, '.html');
  if (base === 'index') return 'index.html';
  if (base === '404') return '404.html';
  return path.join(base, 'index.html');
}

// Páginas cuyo enlace de navegación debe llevar aria-current="page" (CG-02).
const NAV_POR_PAGINA = { index: 'inicio', catalogo: 'catalogo', combos: 'combos' };

function obtenerPorRuta(objeto, ruta) {
  return ruta.split('.').reduce((valor, clave) => (valor == null ? undefined : valor[clave]), objeto);
}

// Sustituye `{{ruta.a.un.valor}}` por el valor de `contexto` en esa ruta; dejando intacto
// el marcador si no existe, para notar rápido un token mal escrito.
function inyectarDatos(html, contexto) {
  return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (coincidencia, ruta) => {
    const valor = obtenerPorRuta(contexto, ruta);
    return valor === undefined || valor === null ? coincidencia : String(valor);
  });
}

function construirContexto(config, nombrePagina) {
  const activa = NAV_POR_PAGINA[nombrePagina];
  const atributoActivo = (clave) => (clave === activa ? 'aria-current="page"' : '');
  return {
    banner: { primerMensaje: config.banner.mensajes[0] },
    config,
    nav: { inicio: atributoActivo('inicio'), catalogo: atributoActivo('catalogo'), combos: atributoActivo('combos') },
  };
}

function generarPaginas(parciales, config) {
  const dirPaginas = path.join(SRC, 'pages');
  if (!existsSync(dirPaginas)) return 0;
  let generadas = 0;
  for (const archivo of readdirSync(dirPaginas)) {
    if (!archivo.endsWith('.html')) continue;
    const nombrePagina = path.basename(archivo, '.html');
    const html = readFileSync(path.join(dirPaginas, archivo), 'utf8');
    const conParciales = insertarParciales(html, parciales);
    const final = inyectarDatos(conParciales, construirContexto(config, nombrePagina));
    const salida = path.join(DIST, rutaSalida(archivo));
    mkdirSync(path.dirname(salida), { recursive: true });
    writeFileSync(salida, final);
    generadas += 1;
  }
  console.log(`✓ ${generadas} página(s) generada(s) desde src/pages/`);
  return generadas;
}

export function build() {
  const datos = validarDatosOFallar();
  limpiarDist();
  copiarEstaticos();
  const parciales = cargarParciales();
  generarPaginas(parciales, datos.config);
  console.log('Build terminado en dist/.');
}

const TIPOS_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

function resolverArchivo(urlPath) {
  let rutaLimpia = decodeURIComponent(urlPath.split('?')[0]);
  if (rutaLimpia.includes('..')) return null;
  let candidato = path.join(DIST, rutaLimpia);
  if (existsSync(candidato) && statSync(candidato).isDirectory()) {
    candidato = path.join(candidato, 'index.html');
  }
  if (!existsSync(candidato) && !path.extname(candidato)) {
    candidato = path.join(DIST, rutaLimpia, 'index.html');
  }
  return existsSync(candidato) ? candidato : null;
}

function iniciarServidorDev() {
  const servidor = createServer((req, res) => {
    const archivo = resolverArchivo(req.url ?? '/');
    if (!archivo) {
      const pagina404 = path.join(DIST, '404.html');
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(existsSync(pagina404) ? readFileSync(pagina404) : 'Página no encontrada');
      return;
    }
    const tipo = TIPOS_MIME[path.extname(archivo)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': tipo });
    res.end(readFileSync(archivo));
  });
  servidor.listen(PUERTO_DEV, () => {
    console.log(`\nServidor local: http://localhost:${PUERTO_DEV}/`);
  });
}

function reconstruirConDebounce() {
  let pendiente = null;
  return () => {
    clearTimeout(pendiente);
    pendiente = setTimeout(() => {
      try {
        build();
      } catch (error) {
        console.error(error.message);
      }
    }, 150);
  };
}

function iniciarModoDev() {
  build();
  iniciarServidorDev();
  const reconstruir = reconstruirConDebounce();
  try {
    const watcher = watch(SRC, { recursive: true }, reconstruir);
    process.on('exit', () => watcher.close());
    console.log('Vigilando cambios en src/ ...');
  } catch {
    console.warn('⚠ Este sistema no soporta vigilancia recursiva de archivos: reconstruye manualmente con "npm run build".');
  }
}

function esModuloPrincipal() {
  const invocado = process.argv[1] ? path.resolve(process.argv[1]) : '';
  return fileURLToPath(import.meta.url) === invocado;
}

if (esModuloPrincipal()) {
  const modoDev = process.argv.includes('--dev');
  try {
    if (modoDev) {
      iniciarModoDev();
    } else {
      build();
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

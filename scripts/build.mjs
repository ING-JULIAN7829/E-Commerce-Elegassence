// Build mínimo del sitio (02-datos.md "Generación del sitio", T0.6).
// Uso: node scripts/build.mjs [--dev]
//
// Convención de parciales (decisión de T0.6, sin regla explícita en los specs,
// registrada en specs/PENDIENTES.md): en src/pages/*.html se insertan con
// comentarios `<!-- include:NOMBRE -->`, que se reemplazan por el contenido de
// templates/NOMBRE.html (sin la extensión en el comentario).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, cpSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validarDatos, buscarPalabrasProhibidas } from './validate-data.mjs';
import { formatearPesos, nombreInspirado, imagenesDePerfume, aplicarMarcadoresEnvio } from '../src/js/core/format.js';
import { ICONOS_FAMILIA, FAMILIA_POR_DEFECTO, parsearNotas, familiaDeNota, notasSinMapear } from '../src/js/core/notas.js';
import { calcularAhorroMaximoCombos } from '../src/js/core/pricing.js';
import { listaDeCombos, nombreCombo } from '../src/js/core/combos.js';
import { htmlImagen, rutaBase, fijarVersionImagenes } from '../src/js/core/imagen.js';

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
    notas: leer('notas.json'),
    politicaTexto: readFileSync(path.join(SRC, 'contenido', 'politica-de-datos.md'), 'utf8'),
  };
  const { errores, advertencias } = validarDatos(datos);
  for (const advertencia of advertencias) console.warn(`⚠ ${advertencia}`);
  if (errores.length > 0) {
    for (const error of errores) console.error(`✗ ${error}`);
    throw new Error(`Validación de datos falló con ${errores.length} error(es).`);
  }
  const sinMapear = notasSinMapear(datos.perfumes, datos.notas.notas);
  if (sinMapear.length > 0) console.warn(`⚠ Notas sin mapear a una familia (usan "aromático"): ${sinMapear.join(', ')}. Agrégalas a src/data/notas.json.`);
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

// IN-07: JSON-LD Organization, solo en Inicio.
function construirJSONLDOrganizacion(config) {
  const datos = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: config.marca.nombre,
    url: config.siteUrl,
    sameAs: Object.values(config.redes ?? {}),
    telephone: config.whatsapp.pedidosVisible,
  };
  return JSON.stringify(datos).replace(/</g, '\\u003c');
}

// Imágenes para compartir (carpeta src/img/og, solo JPG de 1200×630). URL absoluta y sin ?v=.
const IMAGENES_SOCIALES = {
  inicio: { archivo: 'og-inicio.jpg', alt: 'Frascos Elegassence sobre una escalera de piedra blanca: perfumes inspirados en Bogotá' },
  catalogo: { archivo: 'og-catalogo.jpg', alt: 'Encuentra tu aroma: ingredientes de perfumería sobre bloques blancos' },
  combos: { archivo: 'og-combos.jpg', alt: 'Combo Noche Buena: tres frascos Elegassence sobre mármol negro con adornos navideños' },
  perfume: { archivo: 'og-perfume.jpg', alt: 'Manos sosteniendo un frasco de perfume Elegassence con tapa dorada' },
};

function metaSocial(config, clave) {
  const { archivo, alt } = IMAGENES_SOCIALES[clave];
  const url = `${config.siteUrl}/img/og/${archivo}`;
  return [
    `<meta property="og:image" content="${url}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${alt}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image" content="${url}">`,
    `<meta name="twitter:image:alt" content="${alt}">`,
  ].join('\n');
}

// Barra de anuncios (M02): todos los mensajes van en el HTML, el primero activo; ui/banner.js los rota.
function contextoBanner(config) {
  const mensajesHTML = config.banner.mensajes
    .map((m, i) => {
      const contenido = `<span class="banner__largo">${m.largo}</span><span class="banner__corto">${m.corto}</span>`;
      const interior = m.enlace === 'whatsapp' ? `<a href="https://wa.me/${config.whatsapp.pedidos}">${contenido}</a>` : contenido;
      return `<p class="banner__mensaje${i === 0 ? ' is-activo' : ''}">${interior}</p>`;
    })
    .join('');
  return { mensajesHTML };
}


// ---------------------------------------------------------------------------
// M13 · Rendimiento: huella de imágenes, un solo CSS minificado por página, pesos máximos.
// ---------------------------------------------------------------------------

// Huella corta del contenido de src/img (y videos): cambia solo cuando cambia alguna imagen.
function calcularVersionImagenes() {
  const hash = createHash('sha1');
  const recorrer = (dir) => {
    if (!existsSync(dir)) return;
    for (const nombre of readdirSync(dir).sort()) {
      const ruta = path.join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else hash.update(path.relative(SRC, ruta)).update(readFileSync(ruta));
    }
  };
  recorrer(path.join(SRC, 'img'));
  return hash.digest('hex').slice(0, 8);
}

let VERSION_IMAGENES = '';

function minificarCSS(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

const bundlesCSS = new Map();

// Junta las hojas de estilo de una página (en su orden) en un solo archivo minificado con huella en el
// nombre (css/p-<huella>.css): una petición menos y se puede cachear un año sin riesgo.
function empaquetarCSS(html) {
  const patron = /<link rel="stylesheet" href="(\/css\/[a-z0-9-]+\.css)">\s*/g;
  const hojas = [...html.matchAll(patron)].map((m) => m[1]);
  if (hojas.length < 2) return html;
  const clave = hojas.join('|');
  if (!bundlesCSS.has(clave)) {
    const css = hojas.map((h) => minificarCSS(readFileSync(path.join(DIST, h), 'utf8'))).join('\n');
    const nombre = `p-${createHash('sha1').update(css).digest('hex').slice(0, 8)}.css`;
    writeFileSync(path.join(DIST, 'css', nombre), css);
    bundlesCSS.set(clave, `/css/${nombre}`);
  }
  let primero = true;
  return html.replace(patron, () => {
    if (!primero) return '';
    primero = false;
    return `<link rel="stylesheet" href="${bundlesCSS.get(clave)}">\n`;
  });
}

// Agrega ?v=<huella> a las rutas de imágenes escritas a mano en el HTML (las del JS y del build ya la traen).
function versionarImagenesEnHTML(html) {
  if (!VERSION_IMAGENES) return html;
  return html.replace(/(?<![\w.])(\/img\/[^"'\s,)?]+\.(?:avif|webp|jpe?g|png))(?![\w?])/g, `$1?v=${VERSION_IMAGENES}`);
}

function escribirPagina(salida, html) {
  writeFileSync(salida, empaquetarCSS(versionarImagenesEnHTML(html)));
}

// Pesos máximos por archivo (M13): tarjeta 400 px ≤ 40 KB, detalle/1200 px ≤ 150 KB, hero 1920 px ≤ 250 KB.
// Las fotos sueltas (sin ancho en el nombre) se miden como "detalle".
function revisarPesosDeImagenes() {
  const dir = path.join(SRC, 'img');
  if (!existsSync(dir)) return;
  const errores = [];
  const recorrer = (carpeta) => {
    for (const nombre of readdirSync(carpeta)) {
      const ruta = path.join(carpeta, nombre);
      if (statSync(ruta).isDirectory()) {
        recorrer(ruta);
        continue;
      }
      if (!EXTENSIONES_IMAGEN.test(nombre) || nombre === 'logo.jpg') continue;
      const kb = statSync(ruta).size / 1024;
      const relativa = path.relative(dir, ruta).split(path.sep).join('/');
      const esHero = relativa.startsWith('hero/');
      const ancho = Number(nombre.match(/-(\d{3,4})\.[a-z]+$/)?.[1] ?? 0);
      const tope = esHero ? (ancho > 0 && ancho < 1920 ? 150 : 250) : ancho === 400 ? 40 : 150;
      if (kb > tope) errores.push(`img/${relativa}: pesa ${kb.toFixed(0)} KB y el máximo es ${tope} KB`);
    }
  };
  recorrer(dir);
  if (errores.length > 0) {
    for (const e of errores) console.error(`✗ ${e}`);
    throw new Error(`Hay ${errores.length} imagen(es) por encima del peso máximo (M13). Reexpórtalas más livianas.`);
  }
  console.log('✓ Ninguna imagen supera el peso máximo.');
}

// "ahorra hasta N%": se calcula desde combos.json y los precios (nunca se escribe a mano).
let AHORRO_MAXIMO_COMBOS = 0;
let NOMBRES_COMBOS = ''; // nombres visibles hoy (M11); la página los vuelve a calcular en el navegador

const claveSocial = (nombrePagina) => (nombrePagina === 'index' ? 'inicio' : nombrePagina);

function construirContexto(config, nombrePagina) {
  const activa = NAV_POR_PAGINA[nombrePagina];
  const atributoActivo = (clave) => (clave === activa ? 'aria-current="page"' : '');
  return {
    banner: contextoBanner(config),
    config,
    nav: { inicio: atributoActivo('inicio'), catalogo: atributoActivo('catalogo'), combos: atributoActivo('combos') },
    inicio: { jsonLd: nombrePagina === 'index' ? construirJSONLDOrganizacion(config) : '' },
    social: { meta: IMAGENES_SOCIALES[claveSocial(nombrePagina)] ? metaSocial(config, claveSocial(nombrePagina)) : '' },
    combos: { ahorroMaximo: String(AHORRO_MAXIMO_COMBOS), nombresLista: NOMBRES_COMBOS },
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
    escribirPagina(salida, final);
    generadas += 1;
  }
  console.log(`✓ ${generadas} página(s) generada(s) desde src/pages/`);
  return generadas;
}

// ---------------------------------------------------------------------------
// Fase 4 · Detalle (DE-01 a DE-05): 43 páginas generadas desde templates/perfume.html.
// ---------------------------------------------------------------------------

const ETIQUETA_GENERO = { masculina: 'Fragancia masculina', femenina: 'Fragancia femenina', unisex: 'Fragancia unisex' };

function renderizarPlaceholder(archivo, config, clases = '') {
  const etiqueta = config.flags?.mostrarEtiquetasPlaceholder ? `<span class="ph__label">[Foto: ${archivo}]</span>` : '';
  return `<div class="ph ${clases}" data-file="${archivo}">${etiqueta}</div>`;
}

// Plantilla de descripción cuando `descripcion` es null (02-datos.md). No se reutiliza
// ningún texto de marketing de terceros (el diseño trae uno para Versace Eros: no usarlo).
// Frases de ocasión (los datos traen etiquetas cortas como "Cita" o "Clima frío").
const FRASE_OCASION = {
  'Salir de noche': 'salidas de noche',
  Casual: 'planes casuales',
  Cita: 'una cita',
  'Clima frío': 'días de clima frío',
  'Oficina / día': 'la oficina y el día a día',
  Calor: 'días de calor',
  'Fiesta / club': 'fiestas y discoteca',
  'Evento elegante': 'eventos elegantes',
};
const GENERO_PARRAFO = { masculina: 'masculino', femenina: 'femenino', unisex: 'unisex' };
const GENERO_FRAGANCIA = { masculina: 'masculina', femenina: 'femenina', unisex: 'unisex' };

const sinPunto = (texto) => texto.trim().replace(/[.\s]+$/, '');
const enMinuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);
const listaConY = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);

// Párrafo propio de cada perfume (notas, colección y ocasiones). Usa solo datos de perfumes.json: ni
// reseñas ni afirmaciones nuevas. Cuatro estructuras de frase, repartidas por id, y cada oración lleva
// el nombre o las notas del perfume, así que no se repite texto entre páginas (lo comprueba un test).
export function generarDescripcion(perfume) {
  if (perfume.descripcion) return perfume.descripcion;
  const nombre = nombreInspirado(perfume.nombre);
  const ref = `la fragancia inspirada en ${perfume.nombre}`; // para mitad de oración
  const genero = GENERO_PARRAFO[perfume.genero] ?? perfume.genero;
  const generoFragancia = GENERO_FRAGANCIA[perfume.genero] ?? perfume.genero;
  const coleccion = perfume.coleccion;
  const ocasiones = listaConY((perfume.ocasiones ?? []).map((o) => FRASE_OCASION[o] ?? enMinuscula(o)));
  const va = ocasiones ? ` que va bien en ${ocasiones}` : '';
  if (perfume.notasUnica) {
    return `Las notas de ${ref} combinan ${enMinuscula(sinPunto(perfume.notasUnica))}. ${nombre} es una fragancia ${generoFragancia} de la colección ${coleccion}${va}.`;
  }
  const s = enMinuscula(sinPunto(perfume.notas.salida));
  const c = enMinuscula(sinPunto(perfume.notas.corazon));
  const f = enMinuscula(sinPunto(perfume.notas.fondo));
  const variante = [...perfume.id].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7) % 4;
  const plantillas = [
    `${nombre} abre con ${s}, se redondea con ${c} y cierra sobre ${f}. Dentro de la colección ${coleccion}, ${ref} es una fragancia ${generoFragancia}${va}.`,
    `En ${ref}, la salida trae ${s}; en el corazón aparecen ${c} y el fondo queda en ${f}. ${nombre} pertenece a la colección ${coleccion} y es de perfil ${genero}${ocasiones ? `, ideal para ${ocasiones}` : ''}.`,
    `Colección ${coleccion}, perfil ${genero}: ${ref} empieza con ${s}, sigue con ${c} y termina en ${f}. ${ocasiones ? `Para ${ocasiones}, ${ref} es una opción ${generoFragancia}.` : ''}`.trim(),
    `${nombre} arranca con ${s}. Después llegan ${c}, y la base se asienta en ${f}. Dentro de la colección ${coleccion}, ${ref} tiene perfil ${genero}${ocasiones ? ` y acompaña ${ocasiones}` : ''}.`,
  ];
  return plantillas[variante];
}

const ICONO_FLECHA = (direccion) =>
  `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${direccion === 'prev' ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'}" /></svg>`;

function imgGaleria(src, alt, { principal = false } = {}) {
  return htmlImagen({ ruta: src, alt, width: 1200, height: 1200, cargar: principal ? 'eager' : 'lazy', prioridad: principal ? 'high' : undefined });
}

// Galería (DE-01): foto principal grande, flechas anterior/siguiente y miniaturas (una por foto).
// Sin fotos propias se usan las de `config.imagenesPerfumeDefecto` (carpeta de imágenes). El JS (pages/detail.js) lee `data-imagenes`.
function renderizarGaleria(perfume, config) {
  const imagenes = imagenesDePerfume(perfume, config);
  const alt = nombreInspirado(perfume.nombre);
  const unica = imagenes.length < 2; // con una sola foto las flechas quedan inactivas
  const miniaturas = imagenes
    .map(
      (src, i) =>
        `<button type="button" class="detalle-galeria__miniatura foto-producto foto-producto--mini" aria-pressed="${i === 0}" aria-label="Foto ${i + 1} de ${perfume.nombre}" data-miniatura="${i}">${imgGaleria(src, `${nombreInspirado(perfume.nombre)}, foto ${i + 1}`)}</button>`
    )
    .join('');
  const flecha = (direccion, etiqueta) =>
    `<button type="button" class="detalle-galeria__flecha detalle-galeria__flecha--${direccion}" aria-label="${etiqueta}" data-galeria-${direccion} ${unica ? 'disabled' : ''}>${ICONO_FLECHA(direccion)}</button>`;
  const html = `<div class="detalle-galeria__visor">
        <div class="detalle-galeria__principal foto-producto foto-producto--detalle" data-galeria-principal>${imgGaleria(imagenes[0], alt, { principal: true })}</div>
        ${flecha('prev', 'Foto anterior')}
        ${flecha('next', 'Foto siguiente')}
      </div>
      <div class="detalle-galeria__miniaturas" role="group" aria-label="Fotos de ${perfume.nombre}">${miniaturas}</div>`;
  return { html, imagenes };
}

function renderizarTarjetasTamano(perfume, config) {
  return [30, 50, 100]
    .map((tamano) => {
      const { descuento, regular } = config.precios[String(tamano)];
      const seleccionado = tamano === 30;
      const deshabilitado = perfume.disponible === false ? 'disabled' : '';
      return `<button type="button" class="detalle-tamano" aria-pressed="${seleccionado}" data-tamano="${tamano}" data-precio-descuento="${descuento}" data-precio-regular="${regular}" ${deshabilitado}>
        <span class="detalle-tamano__valor">${tamano} ml</span>
        <span class="detalle-tamano__precio">${formatearPesos(descuento)}</span>
        <s class="detalle-tamano__tachado" aria-hidden="true">${formatearPesos(regular)}</s>
      </button>`;
    })
    .join('');
}

function renderizarEnvaseCard(envase, perfume, tamano) {
  const deshabilitado = perfume.disponible === false ? 'disabled' : '';
  const nota = envase.incluido ? 'Incluido' : `+ ${formatearPesos(envase.sobrecosto)}`;
  // Con foto real: <img> con width/height del JSON (evita saltos de diseño). Sin foto: marcador.
  const foto = envase.imagen
    ? `<span class="foto-producto foto-producto--mini detalle-envase__foto">${htmlImagen({ ruta: envase.imagen, alt: `Envase ${envase.nombre} de ${tamano} ml`, width: envase.ancho, height: envase.alto })}</span>`
    : `<span class="ph detalle-envase__foto" data-file="img/envases/${envase.id}.webp"></span>`;
  return `<button type="button" class="detalle-envase" role="radio" aria-checked="${envase.incluido}" data-envase-id="${envase.id}" data-sobrecosto="${envase.sobrecosto}" ${deshabilitado}>
    ${foto}
    <span class="detalle-envase__nombre">${envase.nombre}</span>
    <span class="detalle-envase__costo">${nota}</span>
  </button>`;
}

function renderizarSeccionesEnvase(perfume, envases) {
  const envaseUnico30 = (envases['30'] ?? [])[0];
  const seccion30 = `<div class="detalle-envase-seccion" data-tamano-contenido="30" data-envase-unico="${envaseUnico30?.id ?? ''}">
    <h2 class="detalle-info__subtitulo">Tu envase</h2>
    <div class="detalle-envases" role="radiogroup" aria-label="Envase">${envaseUnico30 ? renderizarEnvaseCard(envaseUnico30, perfume, 30) : ''}</div>
    <p class="detalle-envase-nota">El tamaño de 30 ml se entrega en un solo envase.</p>
  </div>`;
  const seccionesGrandes = [50, 100]
    .map((tamano) => {
      const tarjetas = (envases[String(tamano)] ?? []).map((envase) => renderizarEnvaseCard(envase, perfume, tamano)).join('');
      return `<div class="detalle-envase-seccion" data-tamano-contenido="${tamano}" hidden>
        <h2 class="detalle-info__subtitulo">Elige tu envase</h2>
        <div class="detalle-envases" role="radiogroup" aria-label="Envase">${tarjetas}</div>
      </div>`;
    })
    .join('');
  return seccion30 + seccionesGrandes;
}

// Bloque "Cómo huele" (M06): las notas aparecen UNA sola vez, en tres columnas (Salida · Corazón · Fondo)
// con un ícono por familia. Perfumes con una sola línea de notas: una fila "Notas" hasta completar los datos.
function renderizarChipNota(nota, mapaNotas) {
  const familia = familiaDeNota(nota, mapaNotas.notas) ?? FAMILIA_POR_DEFECTO;
  return `<li class="nota-chip" data-familia="${familia}">${ICONOS_FAMILIA[familia]}<span>${nota}</span></li>`;
}

function renderizarColumnaNotas(titulo, texto, mapaNotas, extra = '') {
  const chips = parsearNotas(texto).map((n) => renderizarChipNota(n, mapaNotas)).join('');
  return `<div class="detalle-nota-col${extra}"><h3 class="detalle-nota-col__titulo">${titulo}</h3><ul class="detalle-nota-col__chips">${chips}</ul></div>`;
}

function renderizarBloqueNotas(perfume, mapaNotas) {
  const columnas = perfume.notasUnica
    ? renderizarColumnaNotas('Notas', perfume.notasUnica, mapaNotas, ' detalle-nota-col--unica')
    : renderizarColumnaNotas('Salida', perfume.notas.salida, mapaNotas) +
      renderizarColumnaNotas('Corazón', perfume.notas.corazon, mapaNotas) +
      renderizarColumnaNotas('Fondo', perfume.notas.fondo, mapaNotas);
  const descripcion = `<p class="detalle-descripcion">${generarDescripcion(perfume)}</p>`;
  return `<section class="detalle-notas-bloque" aria-labelledby="t-notas">
      <h2 id="t-notas" class="detalle-info__subtitulo">Cómo huele</h2>
      <div class="detalle-notas${perfume.notasUnica ? ' detalle-notas--unica' : ''}" data-reveal-stagger>${columnas}</div>
      ${descripcion}
      <p class="detalle-duracion">Duración: 6 a 8 horas.</p>
    </section>`;
}

function construirJSONLD(perfume, config) {
  const urlCanonica = `${config.siteUrl}/perfume/${perfume.id}/`;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: nombreInspirado(perfume.nombre),
    image: `${config.siteUrl}/${rutaBase(imagenesDePerfume(perfume, config)[0])}.jpg`,
    url: urlCanonica,
    sku: perfume.id,
    brand: { '@type': 'Brand', name: config.marca.nombre },
    description: generarDescripcion(perfume),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'COP',
      lowPrice: config.precios['30'].descuento,
      highPrice: config.precios['100'].descuento,
      availability: perfume.disponible === false ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    },
  };
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: config.siteUrl + '/' },
      { '@type': 'ListItem', position: 2, name: 'Catálogo', item: config.siteUrl + '/catalogo/' },
      { '@type': 'ListItem', position: 3, name: perfume.nombre, item: urlCanonica },
    ],
  };
  return JSON.stringify([data, breadcrumb]).replace(/</g, '\\u003c');
}

function construirContextoPerfume(perfume, datos) {
  const { config, envases } = datos;
  const { descuento, regular } = config.precios['30'];
  const mensajeWhatsapp = `Hola, quiero preguntar por ${perfume.nombre} (30 ml).`;
  const galeria = renderizarGaleria(perfume, config);
  return {
    banner: contextoBanner(config),
    config,
    nav: { inicio: '', catalogo: '', combos: '' },
    perfume: {
      titulo: `Inspirado en ${perfume.nombre} · Elegassence`,
      metaDescripcion: `${perfume.nombre}: fragancia ${perfume.genero} de la colección ${perfume.coleccion}, preparada por pedido en Bogotá. Tamaños de 30, 50 y 100 ml.`,
      canonical: `${config.siteUrl}/perfume/${perfume.id}/`,
      nombre: perfume.nombre,
      categoriaLabel: ETIQUETA_GENERO[perfume.genero] ?? '',
      agotadoEtiqueta: perfume.disponible === false ? '<span class="detalle-info__agotado">Agotado</span>' : '',
      disabledSiAgotado: perfume.disponible === false ? 'disabled' : '',
      precioDescuento30: formatearPesos(descuento),
      precioRegular30: formatearPesos(regular),
      casa: perfume.casa,
      coleccion: perfume.coleccion,
      resumenAromas: perfume.aromas.map((a) => a.charAt(0).toUpperCase() + a.slice(1)).join(' · '),
      galeria: galeria.html,
      precargaImagen: `<link rel="preload" as="image" type="image/avif" href="/${rutaBase(galeria.imagenes[0])}.avif" fetchpriority="high">`,
      imagenesJSON: JSON.stringify(galeria.imagenes).replace(/'/g, '&#39;'),
      nombreInspirado: nombreInspirado(perfume.nombre),
      tarjetasTamano: renderizarTarjetasTamano(perfume, config),
      seccionesEnvase: renderizarSeccionesEnvase(perfume, envases),
      bloqueNotas: renderizarBloqueNotas(perfume, datos.notas),
      whatsappHref: `https://wa.me/${config.whatsapp.pedidos}?text=${encodeURIComponent(mensajeWhatsapp)}`,
      jsonLd: construirJSONLD(perfume, config),
    },
    social: { meta: metaSocial(config, 'perfume') },
  };
}

function generarPaginasPerfume(parciales, datos) {
  const plantilla = parciales.get('perfume');
  if (!plantilla) {
    console.warn('⚠ No se encontró templates/perfume.html: no se generaron páginas de perfume.');
    return 0;
  }
  for (const perfume of datos.perfumes) {
    const conParciales = insertarParciales(plantilla, parciales);
    const final = inyectarDatos(conParciales, construirContextoPerfume(perfume, datos));
    const salida = path.join(DIST, 'perfume', perfume.id, 'index.html');
    mkdirSync(path.dirname(salida), { recursive: true });
    escribirPagina(salida, final);
  }
  console.log(`✓ ${datos.perfumes.length} página(s) de perfume generada(s).`);
  return datos.perfumes.length;
}

// ---------------------------------------------------------------------------
// Fase 8 · Legales (LE-01, LE-02): convierte contenido/*.md a HTML en el build
// (títulos, párrafos, listas, negritas). Cero dependencias: sin librería de markdown.
// ---------------------------------------------------------------------------

function escaparHTML(texto) {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Negritas **texto** → <strong>; los comentarios HTML (<!-- CONFIRMAR: ... -->) se
// conservan tal cual, sin escapar, para que sigan siendo comentarios de verdad.
function convertirLineaInline(texto) {
  return texto
    .split(/(<!--.*?-->)/g)
    .map((parte) => (parte.startsWith('<!--') ? parte : escaparHTML(parte).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')))
    .join('');
}

function convertirMarkdownAHtml(markdown) {
  const html = [];
  let listaActual = null;

  function cerrarLista() {
    if (listaActual) {
      html.push(`</${listaActual}>`);
      listaActual = null;
    }
  }

  for (const lineaCruda of markdown.split('\n')) {
    const linea = lineaCruda.trim();
    if (linea === '') {
      cerrarLista();
      continue;
    }
    const encabezado = linea.match(/^(#{1,2})\s+(.*)$/);
    if (encabezado) {
      cerrarLista();
      const nivel = encabezado[1].length;
      const ancla = encabezado[2].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      html.push(`<h${nivel} id="${ancla}">${convertirLineaInline(encabezado[2])}</h${nivel}>`);
      continue;
    }
    const itemNumerado = linea.match(/^\d+\.\s+(.*)$/);
    const itemLista = linea.match(/^-\s+(.*)$/);
    if (itemNumerado || itemLista) {
      const tipo = itemNumerado ? 'ol' : 'ul';
      if (listaActual !== tipo) {
        cerrarLista();
        html.push(`<${tipo}>`);
        listaActual = tipo;
      }
      html.push(`<li>${convertirLineaInline((itemNumerado ?? itemLista)[1])}</li>`);
      continue;
    }
    cerrarLista();
    html.push(`<p>${convertirLineaInline(linea)}</p>`);
  }
  cerrarLista();
  return html.join('\n');
}

const PAGINAS_LEGALES = [
  { archivo: 'politica-de-datos.md', ruta: 'politica-de-datos', titulo: 'Política de tratamiento de datos · Elegassence' },
  { archivo: 'cambios-y-entregas.md', ruta: 'cambios-y-entregas', titulo: 'Cambios y entregas · Elegassence' },
];

function generarPaginasLegales(parciales, config) {
  const plantilla = parciales.get('legal');
  if (!plantilla) {
    console.warn('⚠ No se encontró templates/legal.html: no se generaron las páginas legales.');
    return 0;
  }
  for (const pagina of PAGINAS_LEGALES) {
    const markdown = readFileSync(path.join(SRC, 'contenido', pagina.archivo), 'utf8');
    const contexto = {
      banner: contextoBanner(config),
      config,
      nav: { inicio: '', catalogo: '', combos: '' },
      legal: {
        titulo: pagina.titulo,
        canonical: `${config.siteUrl}/${pagina.ruta}/`,
        contenidoHTML: convertirMarkdownAHtml(aplicarMarcadoresEnvio(markdown, config)),
      },
      social: { meta: metaSocial(config, 'inicio') },
    };
    const conParciales = insertarParciales(plantilla, parciales);
    const final = inyectarDatos(conParciales, contexto);
    const salida = path.join(DIST, pagina.ruta, 'index.html');
    mkdirSync(path.dirname(salida), { recursive: true });
    escribirPagina(salida, final);
  }
  console.log(`✓ ${PAGINAS_LEGALES.length} página(s) legal(es) generada(s).`);
  return PAGINAS_LEGALES.length;
}

// QA-03: sitemap.xml (todas las páginas excepto checkout y 404) y robots.txt.
function generarSitemapYRobots(datos) {
  const { siteUrl } = datos.config;
  const rutas = [
    '/',
    '/catalogo/',
    '/combos/',
    '/politica-de-datos/',
    '/cambios-y-entregas/',
    ...datos.perfumes.map((p) => `/perfume/${p.id}/`),
  ];
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }); // YYYY-MM-DD
  const urls = rutas.map((ruta) => `  <url><loc>${siteUrl}${ruta}</loc><lastmod>${hoy}</lastmod></url>`).join('\n');
  writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );
  writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  console.log('✓ sitemap.xml y robots.txt generados.');
}

// T9.5 / 02-datos.md paso 6: busca palabras prohibidas en todo el HTML generado.
function revisarPalabrasProhibidasEnDist() {
  const errores = [];
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = path.join(dir, nombre);
      if (statSync(ruta).isDirectory()) {
        recorrer(ruta);
        continue;
      }
      if (!nombre.endsWith('.html')) continue;
      const html = readFileSync(ruta, 'utf8');
      errores.push(...buscarPalabrasProhibidas(html, path.relative(DIST, ruta)));
    }
  };
  recorrer(DIST);
  if (errores.length > 0) {
    for (const error of errores) console.error(`✗ ${error}`);
    throw new Error(`Se encontraron palabras prohibidas en ${errores.length} archivo(s) generado(s).`);
  }
  console.log('✓ Sin palabras prohibidas en dist/.');
}

// Fotos de cada perfume: se detectan solas por nombre de archivo en src/img/perfumes/
// ({id}-1.webp, {id}-2.webp, ...). Si el JSON ya trae `imagenes`, se respeta. Sin fotos, las
// páginas y tarjetas usan la imagen por defecto. Agregar fotos no requiere editar ningún JSON.
const EXTENSIONES_IMAGEN = /\.(webp|avif|jpe?g|png)$/i;

// Nombres base (sin extensión) de las imágenes de una carpeta: "versace-eros-1.avif" y
// "versace-eros-1.webp" cuentan como UNA imagen ("versace-eros-1"). La ruta que se guarda en los
// datos es la .webp; las otras dos variantes se derivan de ella (core/imagen.js).
function basesDeImagenes(carpeta) {
  const dir = path.join(SRC, 'img', carpeta);
  if (!existsSync(dir)) return [];
  return [...new Set(readdirSync(dir).filter((a) => EXTENSIONES_IMAGEN.test(a)).map((a) => a.replace(EXTENSIONES_IMAGEN, '')))];
}

function detectarImagenesPerfumes(perfumes) {
  const bases = basesDeImagenes('perfumes');
  for (const perfume of perfumes) {
    if (Array.isArray(perfume.imagenes) && perfume.imagenes.length > 0) continue;
    // Los ids solo llevan minúsculas, números y guiones: basta comparar el prefijo `{id}-`.
    perfume.imagenes = bases
      .filter((b) => b.startsWith(`${perfume.id}-`))
      .map((b) => ({ b, n: Number(b.slice(perfume.id.length + 1).match(/^(\d+)$/)?.[1]) }))
      .filter((x) => Number.isFinite(x.n) && x.n > 0)
      .sort((x, y) => x.n - y.n)
      .map((x) => `img/perfumes/${x.b}.webp`);
  }
}

// Fotos de combos: `src/img/combos/{id}.webp` (+ .avif y .jpg). Se detectan solas y se escriben
// como `imagen` en el JSON que lee el navegador; sin foto, la tarjeta pinta el marcador.
function detectarImagenesCombos(combos) {
  const bases = basesDeImagenes('combos');
  for (const combo of combos) {
    if (combo.imagen) continue;
    combo.imagen = bases.includes(combo.id) ? `img/combos/${combo.id}.webp` : null;
  }
}

// Respaldo de formatos: toda imagen de dist/img debe existir en AVIF, WebP y JPG con el mismo
// nombre, porque se sirven con <picture> (un <source> con archivo faltante NO cae al siguiente
// formato: la imagen se vería rota). logo.jpg es solo el icono del sitio.
const IMAGENES_SOLO_JPG = new Set(['logo.jpg']);

function revisarVariantesDeImagenes() {
  const dir = path.join(DIST, 'img');
  if (!existsSync(dir)) return;
  const formatosPorBase = new Map();
  const recorrer = (carpeta) => {
    for (const nombre of readdirSync(carpeta)) {
      const ruta = path.join(carpeta, nombre);
      if (statSync(ruta).isDirectory()) {
        recorrer(ruta);
        continue;
      }
      if (IMAGENES_SOLO_JPG.has(nombre) || !EXTENSIONES_IMAGEN.test(nombre) || path.relative(dir, ruta).startsWith('og' + path.sep)) continue;
      const base = rutaBase(path.relative(dir, ruta).split(path.sep).join('/'));
      const ext = path.extname(nombre).slice(1).toLowerCase().replace('jpeg', 'jpg');
      formatosPorBase.set(base, (formatosPorBase.get(base) ?? new Set()).add(ext));
    }
  };
  recorrer(dir);
  const errores = [];
  for (const [base, formatos] of formatosPorBase) {
    const faltan = ['avif', 'webp', 'jpg'].filter((f) => !formatos.has(f));
    if (faltan.length > 0) errores.push(`img/${base}: faltan ${faltan.join(', ')}`);
  }
  if (errores.length > 0) {
    for (const e of errores) console.error(`✗ ${e}`);
    throw new Error(
      `Hay ${errores.length} imagen(es) sin las 3 variantes (avif, webp, jpg). Genera las que faltan con: python scripts/generar-imagenes.py ORIGEN src/img/RUTA_SIN_EXTENSION --ancho 1000`
    );
  }
  console.log(`✓ ${formatosPorBase.size} imagen(es), cada una en AVIF + WebP + JPG.`);
}

export function build() {
  const datos = validarDatosOFallar();
  AHORRO_MAXIMO_COMBOS = calcularAhorroMaximoCombos(listaDeCombos(datos.combos), datos.config);
  NOMBRES_COMBOS = listaDeCombos(datos.combos).map((c) => nombreCombo(c)).join(', ');
  // Los mensajes del banner pueden usar {ahorroMaximoCombos}; se reemplaza antes de generar páginas.
  datos.config.banner.mensajes = datos.config.banner.mensajes.map((m) => ({
    ...m,
    largo: aplicarMarcadoresEnvio(m.largo.replaceAll('{ahorroMaximoCombos}', String(AHORRO_MAXIMO_COMBOS)), datos.config),
    corto: aplicarMarcadoresEnvio(m.corto.replaceAll('{ahorroMaximoCombos}', String(AHORRO_MAXIMO_COMBOS)), datos.config),
  }));
  VERSION_IMAGENES = calcularVersionImagenes();
  fijarVersionImagenes(VERSION_IMAGENES);
  datos.config.versionImagenes = VERSION_IMAGENES;
  revisarPesosDeImagenes();
  detectarImagenesPerfumes(datos.perfumes);
  detectarImagenesCombos(datos.combos.combos);
  limpiarDist();
  copiarEstaticos();
  // El navegador lee este JSON (catálogo, inicio, combos): lleva las fotos detectadas.
  writeFileSync(path.join(DIST, 'data', 'perfumes.json'), JSON.stringify(datos.perfumes, null, 2));
  writeFileSync(path.join(DIST, 'data', 'combos.json'), JSON.stringify(datos.combos, null, 2));
  // El banner del navegador lee este JSON: lleva el "hasta N%" ya calculado.
  writeFileSync(path.join(DIST, 'data', 'config.json'), JSON.stringify(datos.config, null, 2));
  const parciales = cargarParciales();
  generarPaginas(parciales, datos.config);
  generarPaginasPerfume(parciales, datos);
  generarPaginasLegales(parciales, datos.config);
  generarSitemapYRobots(datos);
  revisarPalabrasProhibidasEnDist();
  revisarVariantesDeImagenes();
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
      // Cada reconstrucción corre en un proceso nuevo: así recoge también los cambios hechos en
      // scripts/ y en los módulos que importa el build (un `build()` en este mismo proceso usaría
      // el código viejo en memoria y, por ejemplo, no pondría fotos nuevas en los JSON).
      const resultado = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit' });
      if (resultado.status !== 0) console.error('✗ La reconstrucción falló (ver mensajes arriba).');
    }, 150);
  };
}

function iniciarModoDev() {
  build();
  iniciarServidorDev();
  const reconstruir = reconstruirConDebounce();
  try {
    const watcher = watch(SRC, { recursive: true }, reconstruir);
    const watcherScripts = watch(path.join(RAIZ, 'scripts'), { recursive: true }, reconstruir);
    process.on('exit', () => {
      watcher.close();
      watcherScripts.close();
    });
    console.log('Vigilando cambios en src/ y scripts/ ...');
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

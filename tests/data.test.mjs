import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { validarDatos } from '../scripts/validate-data.mjs';
import { listaDeCombos } from '../src/js/core/combos.js';

const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raizDatos = path.join(raizProyecto, 'src', 'data');

function cargarDatosReales() {
  const leer = (archivo) => JSON.parse(readFileSync(path.join(raizDatos, archivo), 'utf8'));
  return {
    perfumes: leer('perfumes.json'),
    combos: listaDeCombos(leer('combos.json')),
    envases: leer('envases.json'),
    config: leer('config.json'),
    politicaTexto: readFileSync(path.join(raizProyecto, 'src', 'contenido', 'politica-de-datos.md'), 'utf8'),
  };
}

function perfumeBase(overrides = {}) {
  return {
    id: 'perfume-base',
    nombre: 'Perfume base',
    casa: 'Casa',
    genero: 'masculina',
    coleccion: 'Fresca',
    aromas: ['fresco'],
    notasTags: [],
    notas: { salida: '', corazon: '', fondo: '' },
    notasUnica: null,
    ocasiones: [],
    descripcion: null,
    disponible: true,
    orden: 1,
    imagenes: [],
    ...overrides,
  };
}

function datosMinimosValidos() {
  const config = {
    precios: {
      30: { descuento: 25000, regular: 35000, provisional: false },
      50: { descuento: 37000, regular: 52000, provisional: false },
      100: { descuento: 60000, regular: 84000, provisional: false },
    },
    recomendados: {},
    combosInicio: [],
    webhookUrl: 'https://ejemplo.n8n.cloud/webhook/pedido',
  };
  const envases = {
    30: [{ id: 'e30-1', nombre: 'Envase', sobrecosto: 0, incluido: true, imagen: null, provisional: false }],
  };
  const combos = [{ id: 'combo-base', nombreMarca: 'Combo base', nombreTemporada: 'Combo navideño', slugs: ['combo-base'], espacios: [30, 30], precio: 40000, porSeparado: 70000, orden: 1 }];
  return { perfumes: [perfumeBase({ imagenes: ['x.webp'] })], combos, envases, config };
}

describe('validarDatos contra los datos reales de src/data', () => {
  test('no produce errores bloqueantes', () => {
    const { errores } = validarDatos(cargarDatosReales());
    assert.deepEqual(errores, []);
  });

  test('las advertencias conocidas (provisional, sin imágenes, webhook vacío) siguen documentadas en PENDIENTES.md', () => {
    const { advertencias } = validarDatos(cargarDatosReales());
    assert.ok(advertencias.length > 0);
  });
});

describe('validarDatos: reglas individuales (02-datos.md)', () => {
  test('no exige una cantidad fija de perfumes (agregar o quitar uno no rompe la validación)', () => {
    const datos = datosMinimosValidos();
    datos.perfumes.push(perfumeBase({ id: 'perfume-nuevo', orden: 2, imagenes: ['y.webp'] }));
    const { errores } = validarDatos(datos);
    assert.deepEqual(errores, []);
  });

  test('falla si perfumes.json queda vacío', () => {
    const datos = datosMinimosValidos();
    datos.perfumes = [];
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('vacío')));
  });

  test('falla si hay ids de perfume repetidos', () => {
    const datos = datosMinimosValidos();
    datos.perfumes.push(perfumeBase({ id: 'perfume-base' }));
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('repetido')));
  });

  test('falla si un perfume tiene un género inválido', () => {
    const datos = datosMinimosValidos();
    datos.perfumes[0].genero = 'otro';
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('género inválido')));
  });

  test('falla si un perfume no tiene aromas', () => {
    const datos = datosMinimosValidos();
    datos.perfumes[0].aromas = [];
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('no tiene aromas')));
  });

  test('falla si un aroma no está en la lista válida', () => {
    const datos = datosMinimosValidos();
    datos.perfumes[0].aromas = ['picante'];
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('aroma inválido')));
  });

  test('falla si un combo tiene un espacio fuera de 30/50/100', () => {
    const datos = datosMinimosValidos();
    datos.combos[0].espacios = [30, 40];
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('espacio inválido')));
  });

  test('falla si el precio del combo no ahorra frente a comprar por separado', () => {
    const datos = datosMinimosValidos();
    datos.combos[0].espacios = [30, 30];
    datos.combos[0].precio = 70000; // por separado = 70000 (2 × 35.000), sin ahorro
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('no ahorra')));
  });

  test('falla si recomendados referencia un perfume inexistente', () => {
    const datos = datosMinimosValidos();
    datos.config.recomendados = { hombre: ['no-existe'] };
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('recomendados.hombre')));
  });

  test('falla si combosInicio referencia un combo inexistente', () => {
    const datos = datosMinimosValidos();
    datos.config.combosInicio = ['no-existe'];
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('combosInicio')));
  });

  test('falla si el texto de la política no contiene config.politicas.datosVersion (LE-01)', () => {
    const datos = cargarDatosReales();
    datos.politicaTexto = datos.politicaTexto.replaceAll(datos.config.politicas.datosVersion, 'otra-version');
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('datosVersion')));
  });

  test('la política real contiene la versión vigente (LE-01)', () => {
    const datos = cargarDatosReales();
    assert.ok(datos.politicaTexto.includes(datos.config.politicas.datosVersion));
  });

  test('falla si aparece una palabra prohibida (con o sin tilde)', () => {
    const datos = datosMinimosValidos();
    datos.perfumes[0].descripcion = 'Esta es una réplica de otra fragancia.';
    const { errores } = validarDatos(datos);
    assert.ok(errores.some((e) => e.includes('palabra prohibida')));
  });

  test('no marca falso positivo con el booleano JSON "false"', () => {
    const datos = datosMinimosValidos();
    datos.envases[30][0].incluido = false;
    const { errores } = validarDatos(datos);
    assert.ok(!errores.some((e) => e.includes('palabra prohibida')));
  });

  test('advierte (sin bloquear) si un perfume queda disponible: false', () => {
    const datos = datosMinimosValidos();
    datos.perfumes[0].disponible = false;
    const { errores, advertencias } = validarDatos(datos);
    assert.ok(!errores.some((e) => e.includes('no disponible')));
    assert.ok(advertencias.some((a) => a.includes('no disponibles')));
  });

  test('advierte si webhookUrl está vacío', () => {
    const datos = datosMinimosValidos();
    datos.config.webhookUrl = '';
    const { advertencias } = validarDatos(datos);
    assert.ok(advertencias.some((a) => a.includes('webhookUrl')));
  });
});

describe('imágenes de perfumes por defecto', () => {
  test('imagenesDePerfume usa las de config.imagenesPerfumeDefecto cuando no hay fotos y respeta las reales', async () => {
    const { imagenesDePerfume } = await import('../src/js/core/format.js');
    const config = { imagenesPerfumeDefecto: ['img/envases/envase-50-ebano.webp', 'img/envases/envase-100-azabache.webp'] };
    assert.deepEqual(imagenesDePerfume({ imagenes: [] }, config), config.imagenesPerfumeDefecto);
    assert.deepEqual(imagenesDePerfume({}, config), config.imagenesPerfumeDefecto);
    assert.deepEqual(imagenesDePerfume({ imagenes: ['img/perfumes/a-1.webp'] }, config), ['img/perfumes/a-1.webp']);
  });

  test('sin config usa Ébano como imagen por defecto', async () => {
    const { imagenesDePerfume } = await import('../src/js/core/format.js');
    assert.deepEqual(imagenesDePerfume({}), ['img/envases/envase-50-ebano.webp']);
  });

  test('las imágenes por defecto de config.json existen en src/img y la primera es Ébano', () => {
    const { config } = cargarDatosReales();
    assert.equal(config.imagenesPerfumeDefecto[0], 'img/envases/envase-50-ebano.webp');
    for (const ruta of config.imagenesPerfumeDefecto) {
      assert.ok(existsSync(path.join(raizProyecto, 'src', ruta)), `${ruta} no existe`);
    }
  });

  test('nombreInspirado antepone la palabra "Inspirado en"', async () => {
    const { nombreInspirado } = await import('../src/js/core/format.js');
    assert.equal(nombreInspirado('Versace Eros'), 'Inspirado en Versace Eros');
  });
});

describe('combos.json como fuente única (M11)', () => {
  const crudo = () => ({
    temporada: { activa: true, nombre: 'Navidad', hasta: '2026-12-31' },
    regla: 'Cada fragancia del combo debe ser distinta.',
    combos: datosMinimosValidos().combos,
  });

  test('acepta el archivo { temporada, combos }', () => {
    const datos = { ...datosMinimosValidos(), combos: crudo() };
    assert.deepEqual(validarDatos(datos).errores, []);
  });

  test('falla si porSeparado no cuadra con la suma de los precios regulares (tachados)', () => {
    const archivo = crudo();
    archivo.combos[0].porSeparado = 60000;
    const { errores } = validarDatos({ ...datosMinimosValidos(), combos: archivo });
    assert.ok(errores.some((e) => e.includes('porSeparado')));
  });

  test('falla si un slug se repite entre combos', () => {
    const archivo = crudo();
    archivo.combos.push({ ...archivo.combos[0], id: 'otro', slugs: ['combo-base'] });
    const { errores } = validarDatos({ ...datosMinimosValidos(), combos: archivo });
    assert.ok(errores.some((e) => e.includes('se repite')));
  });

  test('falla si el archivo trae costos o ganancias', () => {
    const archivo = crudo();
    archivo.combos[0].ganancia = 12000;
    const { errores } = validarDatos({ ...datosMinimosValidos(), combos: archivo });
    assert.ok(errores.some((e) => e.includes('dato interno')));
  });

  test('falla con palabras prohibidas en los textos', () => {
    const archivo = crudo();
    archivo.combos[0].descripcion = 'Una réplica perfecta';
    const { errores } = validarDatos({ ...datosMinimosValidos(), combos: archivo });
    assert.ok(errores.some((e) => e.includes('prohibida')));
  });
});


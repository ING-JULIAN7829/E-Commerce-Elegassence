import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  quitarAcentos,
  coincideBusqueda,
  filtrarCatalogo,
  ordenarCatalogo,
  paginar,
  obtenerPaginaCatalogo,
  leerEstadoDesdeURL,
  estadoAParametros,
  obtenerRelacionados,
} from '../src/js/core/catalog.js';

const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const perfumes = JSON.parse(readFileSync(path.join(raizProyecto, 'src', 'data', 'perfumes.json'), 'utf8'));

describe('búsqueda sin tildes (CA-02)', () => {
  test('"lancome" encuentra "Lancôme"', () => {
    assert.equal(quitarAcentos('Lancôme'), 'Lancome');
    const resultado = filtrarCatalogo(perfumes, { busqueda: 'lancome' });
    assert.ok(resultado.some((p) => p.casa === 'Lancôme'));
  });

  test('coincideBusqueda ignora mayúsculas y tildes en nombre, casa y notas', () => {
    const perfume = { nombre: 'Dior Sauvage', casa: 'Dior', notasTags: ['Cítrico'] };
    assert.ok(coincideBusqueda(perfume, 'CITRICO'));
    assert.ok(coincideBusqueda(perfume, 'sauvage'));
  });

  test('buscar "yara" muestra los 4 perfumes de la línea Yara', () => {
    const resultado = filtrarCatalogo(perfumes, { busqueda: 'yara' });
    assert.equal(resultado.length, 4);
  });

  test('buscar "xyz" no muestra nada', () => {
    assert.equal(filtrarCatalogo(perfumes, { busqueda: 'xyz' }).length, 0);
  });

  test('búsqueda vacía no filtra nada', () => {
    assert.equal(filtrarCatalogo(perfumes, { busqueda: '' }).length, perfumes.length);
  });
});

describe('filtro por categoría y aroma (CA-01)', () => {
  // Los conteos se calculan desde los datos: agregar un perfume no obliga a editar estas pruebas.
  const contar = (genero) => perfumes.filter((p) => p.genero === genero).length;

  test('cada categoría muestra exactamente los perfumes de su género', () => {
    assert.equal(filtrarCatalogo(perfumes, { categoria: 'femeninas' }).length, contar('femenina'));
    assert.equal(filtrarCatalogo(perfumes, { categoria: 'masculinas' }).length, contar('masculina'));
    assert.equal(filtrarCatalogo(perfumes, { categoria: 'unisex' }).length, contar('unisex'));
  });

  test('"todas" (o sin categoría) no filtra por género', () => {
    assert.equal(filtrarCatalogo(perfumes, { categoria: 'todas' }).length, perfumes.length);
    assert.equal(filtrarCatalogo(perfumes, {}).length, perfumes.length);
  });

  test('con aroma dulce + floral se muestran los que tengan al menos uno de los dos', () => {
    const esperado = perfumes.filter((p) => p.aromas.includes('dulce') || p.aromas.includes('floral'));
    const resultado = filtrarCatalogo(perfumes, { aromas: ['dulce', 'floral'] });
    assert.equal(resultado.length, esperado.length);
  });

  test('categoría y aroma se combinan con Y, aroma es OR entre sí', () => {
    const resultado = filtrarCatalogo(perfumes, { categoria: 'femeninas', aromas: ['dulce'] });
    assert.ok(resultado.every((p) => p.genero === 'femenina' && p.aromas.includes('dulce')));
  });
});

describe('orden y paginación (CA-03)', () => {
  test('ordenarCatalogo respeta el campo orden ascendente', () => {
    const ordenado = ordenarCatalogo(perfumes);
    for (let i = 1; i < ordenado.length; i += 1) {
      assert.ok(ordenado[i].orden >= ordenado[i - 1].orden);
    }
  });

  test('la paginación reparte todos los perfumes en páginas de 12', () => {
    const totalPaginas = Math.ceil(perfumes.length / 12);
    const p1 = paginar(perfumes, 1);
    assert.equal(p1.totalPaginas, totalPaginas);
    let suma = 0;
    for (let n = 1; n <= totalPaginas; n += 1) {
      const pagina = paginar(perfumes, n);
      assert.ok(pagina.items.length <= 12);
      suma += pagina.items.length;
    }
    assert.equal(suma, perfumes.length);
  });

  test('una página fuera de rango se ajusta al límite más cercano', () => {
    assert.equal(paginar(perfumes, 0).pagina, 1);
    assert.equal(paginar(perfumes, 999).pagina, Math.ceil(perfumes.length / 12));
  });

  test('obtenerPaginaCatalogo combina filtro + orden + paginación', () => {
    const resultado = obtenerPaginaCatalogo(perfumes, { categoria: 'femeninas', pagina: 2 });
    const femeninas = perfumes.filter((p) => p.genero === 'femenina').length;
    assert.equal(resultado.total, femeninas);
    assert.equal(resultado.totalPaginas, Math.ceil(femeninas / 12));
    assert.equal(resultado.items.length, femeninas - 12);
  });
});

describe('estado en la URL (CA-04)', () => {
  test('lee categoría, aromas, búsqueda y página desde los parámetros', () => {
    const params = new URLSearchParams('categoria=femeninas&aroma=dulce,floral&q=yara&pagina=2');
    const estado = leerEstadoDesdeURL(params);
    assert.deepEqual(estado, { categoria: 'femeninas', aromas: ['dulce', 'floral'], busqueda: 'yara', pagina: 2 });
  });

  test('parámetros inválidos se ignoran y vuelven al valor por defecto', () => {
    const params = new URLSearchParams('categoria=marcianos&aroma=picante,dulce&pagina=-5');
    const estado = leerEstadoDesdeURL(params);
    assert.equal(estado.categoria, 'todas');
    assert.deepEqual(estado.aromas, ['dulce']);
    assert.equal(estado.pagina, 1);
  });

  test('sin parámetros devuelve el estado por defecto', () => {
    const estado = leerEstadoDesdeURL(new URLSearchParams(''));
    assert.deepEqual(estado, { categoria: 'todas', aromas: [], busqueda: '', pagina: 1 });
  });

  test('estadoAParametros es el inverso de leerEstadoDesdeURL (omite valores por defecto)', () => {
    const estado = { categoria: 'femeninas', aromas: ['dulce', 'floral'], busqueda: 'yara', pagina: 2 };
    const params = estadoAParametros(estado);
    assert.equal(params.toString(), 'categoria=femeninas&aroma=dulce%2Cfloral&q=yara&pagina=2');
    assert.deepEqual(leerEstadoDesdeURL(params), estado);
  });

  test('el estado por defecto no agrega parámetros a la URL', () => {
    const params = estadoAParametros({ categoria: 'todas', aromas: [], busqueda: '', pagina: 1 });
    assert.equal(params.toString(), '');
  });
});

describe('obtenerRelacionados (DE-02)', () => {
  const base = { aromas: [], genero: 'masculina', orden: 1, disponible: true };

  test('puntúa por aromas compartidos + 1 si es la misma categoría, y excluye al propio', () => {
    const perfumes = [
      { ...base, id: 'actual', aromas: ['dulce', 'floral'] },
      { ...base, id: 'identico', aromas: ['dulce', 'floral'], orden: 5 }, // 2 aromas + misma categoría = 3
      { ...base, id: 'un-aroma', aromas: ['dulce'], genero: 'femenina', orden: 2 }, // 1 aroma, distinta categoría = 1
      { ...base, id: 'solo-categoria', aromas: [], orden: 3 }, // 0 aromas, misma categoría = 1
      { ...base, id: 'sin-relacion', aromas: ['especiado'], genero: 'unisex', orden: 4 }, // 0
    ];
    const resultado = obtenerRelacionados(perfumes, 'actual', 4);
    assert.deepEqual(
      resultado.map((p) => p.id),
      ['identico', 'un-aroma', 'solo-categoria', 'sin-relacion']
    );
    assert.ok(!resultado.some((p) => p.id === 'actual'));
  });

  test('en empate de puntaje, desempata por orden ascendente', () => {
    const perfumes = [
      { ...base, id: 'actual', aromas: ['dulce'] },
      { ...base, id: 'b', aromas: ['dulce'], orden: 20 },
      { ...base, id: 'a', aromas: ['dulce'], orden: 2 },
    ];
    const resultado = obtenerRelacionados(perfumes, 'actual', 2);
    assert.deepEqual(resultado.map((p) => p.id), ['a', 'b']);
  });

  test('devuelve como mucho `cantidad` perfumes', () => {
    const perfumes = Array.from({ length: 10 }, (_, i) => ({ ...base, id: `p${i}`, orden: i }));
    perfumes[0].id = 'actual';
    assert.equal(obtenerRelacionados(perfumes, 'actual', 4).length, 4);
  });

  test('si el perfume no existe, devuelve una lista vacía', () => {
    assert.deepEqual(obtenerRelacionados([base], 'no-existe'), []);
  });
});

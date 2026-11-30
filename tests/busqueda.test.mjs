import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buscarPerfumes, coincide, normalizarTexto } from '../src/js/core/busqueda.js';
import { sugerirAleatorios, mezclar } from '../src/js/core/sugerencias.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const perfumes = JSON.parse(readFileSync(path.join(raiz, 'src', 'data', 'perfumes.json'), 'utf8'));

describe('búsqueda compartida (M05)', () => {
  test('normaliza tildes y diéresis', () => {
    assert.equal(normalizarTexto('Olympéa'), 'olympea');
    assert.equal(normalizarTexto('Lancôme'), 'lancome');
  });
  test('"olympea" encuentra Olympéa', () => {
    assert.ok(buscarPerfumes(perfumes, 'olympea').some((p) => /Olymp/.test(p.nombre)));
  });
  test('"yara" devuelve las 4 Yara', () => {
    const r = buscarPerfumes(perfumes, 'yara').filter((p) => /yara/i.test(p.nombre));
    assert.equal(r.length, 4);
  });
  test('"lattafa" devuelve las de Lattafa', () => {
    const esperadas = perfumes.filter((p) => p.casa === 'Lattafa').length;
    assert.ok(buscarPerfumes(perfumes, 'lattafa').length >= esperadas);
  });
  test('"vainilla" devuelve perfumes con esa nota', () => {
    const r = buscarPerfumes(perfumes, 'vainilla');
    assert.ok(r.length > 0);
    assert.ok(r.every((p) => coincide(p, 'vainilla')));
  });
  test('primero el nombre y al final las notas', () => {
    const lista = [
      { id: 'a', nombre: 'Casa Otro', casa: 'Casa', notasTags: ['Vainilla'], orden: 1 },
      { id: 'b', nombre: 'Casa Vainilla Noir', casa: 'Casa', notasTags: [], orden: 2 },
    ];
    assert.deepEqual(buscarPerfumes(lista, 'vainilla').map((p) => p.id), ['b', 'a']);
  });
});

describe('sugerencias aleatorias (M05/M06)', () => {
  test('nunca incluye excluidos ni repite', () => {
    for (let i = 0; i < 30; i += 1) {
      const r = sugerirAleatorios({ perfumes, cantidad: 4, excluir: [perfumes[0].id] });
      assert.equal(r.length, 4);
      assert.ok(!r.some((p) => p.id === perfumes[0].id));
      assert.equal(new Set(r.map((p) => p.id)).size, 4);
    }
  });
  test('primero los preferidos y luego completa con el resto', () => {
    const preferidos = perfumes.filter((p) => p.genero === 'unisex').slice(0, 2);
    const ids = new Set(preferidos.map((p) => p.id));
    const r = sugerirAleatorios({ perfumes: [...preferidos, ...perfumes.filter((p) => !ids.has(p.id))], cantidad: 4, preferir: (p) => ids.has(p.id) });
    assert.ok(ids.has(r[0].id) && ids.has(r[1].id));
    assert.equal(r.length, 4);
  });
  test('mezclar no altera la lista original', () => {
    const original = [1, 2, 3, 4, 5];
    mezclar(original);
    assert.deepEqual(original, [1, 2, 3, 4, 5]);
  });
});

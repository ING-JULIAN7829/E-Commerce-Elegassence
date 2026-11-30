import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parsearNotas, notasSinMapear, ICONOS_FAMILIA } from '../src/js/core/notas.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (a) => JSON.parse(readFileSync(path.join(raiz, 'src', 'data', a), 'utf8'));

describe('notas olfativas (M06)', () => {
  test('parte el texto en notas sueltas', () => {
    assert.deepEqual(parsearNotas('Pimienta negra, tabaco y piña.'), ['Pimienta negra', 'Tabaco', 'Piña']);
    assert.deepEqual(parsearNotas('Café e iris.'), ['Café', 'Iris']);
  });
  test('todas las notas del catálogo están mapeadas a una familia con ícono', () => {
    const { notas, familias } = leer('notas.json');
    assert.deepEqual(notasSinMapear(leer('perfumes.json'), notas), []);
    for (const familia of Object.values(notas)) assert.ok(ICONOS_FAMILIA[familia], familia);
    assert.equal(Object.keys(familias).length, 10);
    assert.equal(Object.keys(ICONOS_FAMILIA).length, 10);
  });
});

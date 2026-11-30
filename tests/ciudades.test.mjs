import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { CIUDADES_COLOMBIA, CIUDAD_BOGOTA, esCiudadValida } from '../src/js/core/ciudades.js';

describe('ciudades de Colombia (checkout)', () => {
  test('Bogotá D.C. va primero (por defecto) y las demás sin repetir y en orden alfabético', () => {
    assert.equal(CIUDADES_COLOMBIA[0], CIUDAD_BOGOTA);
    const otras = CIUDADES_COLOMBIA.slice(1);
    assert.equal(new Set(otras).size, otras.length);
    assert.deepEqual(otras, [...otras].sort((a, b) => a.localeCompare(b, 'es')));
    assert.ok(otras.length > 80);
  });
  test('esCiudadValida', () => {
    for (const c of ['Bogotá D.C.', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Bucaramanga']) assert.equal(esCiudadValida(c), true, c);
    assert.equal(esCiudadValida('Narnia'), false);
    assert.equal(esCiudadValida(''), false);
  });
});

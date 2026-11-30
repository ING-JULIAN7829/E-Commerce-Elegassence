import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { firmaDelCarrito, construirParametrosCheckout, registrarInicioDeCompra } from '../src/js/integrations/meta-pixel.js';

const resultado = {
  total: 90000,
  lineas: [
    { key: 'perfume:a:30:e1', tipo: 'perfume', perfumeId: 'a', cantidad: 2 },
    { key: 'combo:trio-esencia:a,b,c', tipo: 'combo', comboId: 'trio-esencia', cantidad: 1 },
  ],
};
const memoria = () => {
  const d = new Map();
  return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => d.set(k, v) };
};

describe('InitiateCheckout (Meta)', () => {
  test('parámetros: ids de producto, comboId en combos, unidades, total entero y COP, sin datos personales', () => {
    assert.deepEqual(construirParametrosCheckout(resultado), {
      content_type: 'product',
      content_ids: ['a', 'trio-esencia'],
      num_items: 3,
      value: 90000,
      currency: 'COP',
    });
  });

  test('se envía una sola vez por carrito y otra vez si el carrito cambia', () => {
    const almacen = memoria();
    const llamadas = [];
    const fbq = (...args) => llamadas.push(args);
    assert.equal(registrarInicioDeCompra(resultado, { fbq, almacen }), true);
    assert.equal(registrarInicioDeCompra(resultado, { fbq, almacen }), false);
    const cambiado = { ...resultado, lineas: [{ ...resultado.lineas[0], cantidad: 3 }, resultado.lineas[1]] };
    assert.equal(registrarInicioDeCompra(cambiado, { fbq, almacen }), true);
    assert.equal(llamadas.length, 2);
    assert.deepEqual(llamadas[0].slice(0, 2), ['track', 'InitiateCheckout']);
  });

  test('sin píxel o sin ítems no hace nada ni rompe', () => {
    assert.equal(registrarInicioDeCompra(resultado, { fbq: undefined, almacen: memoria() }), false);
    assert.equal(registrarInicioDeCompra({ ...resultado, lineas: [] }, { fbq: () => {}, almacen: memoria() }), false);
    assert.equal(registrarInicioDeCompra(resultado, { fbq: () => { throw new Error('x'); }, almacen: memoria() }), false);
  });

  test('la firma no depende del orden de las líneas', () => {
    assert.equal(firmaDelCarrito(resultado.lineas), firmaDelCarrito([...resultado.lineas].reverse()));
  });
});

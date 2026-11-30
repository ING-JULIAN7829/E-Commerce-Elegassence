import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  idLineaPerfume,
  idLineaCombo,
  crearCarritoVacio,
  agregarLineaPerfume,
  agregarLineaCombo,
  registrarDatosValidacion,
  establecerCantidad,
  quitarLinea,
  totalUnidades,
  depurarCarrito,
  guardarCarrito,
  cargarCarrito,
  escucharCambiosEntrePestanas,
} from '../src/js/core/cart.js';

// localStorage simulado (no existe en Node) para probar persistencia (RN-09, QA-06).
class LocalStorageSimulado {
  #datos = new Map();
  getItem(clave) {
    return this.#datos.has(clave) ? this.#datos.get(clave) : null;
  }
  setItem(clave, valor) {
    this.#datos.set(clave, String(valor));
  }
  removeItem(clave) {
    this.#datos.delete(clave);
  }
  clear() {
    this.#datos.clear();
  }
}

beforeEach(() => {
  globalThis.localStorage = new LocalStorageSimulado();
});

describe('identidad de líneas', () => {
  test('la misma combinación perfume+tamaño+envase produce la misma clave', () => {
    assert.equal(idLineaPerfume('versace-eros', 30, 'e30-1'), idLineaPerfume('versace-eros', 30, 'e30-1'));
  });

  test('cambiar el envase o el tamaño cambia la clave', () => {
    assert.notEqual(idLineaPerfume('versace-eros', 30, 'e30-1'), idLineaPerfume('versace-eros', 50, 'e50-1'));
    assert.notEqual(idLineaPerfume('versace-eros', 50, 'e50-1'), idLineaPerfume('versace-eros', 50, 'e50-2'));
  });

  test('un combo con las mismas fragancias en el mismo orden produce la misma clave', () => {
    assert.equal(idLineaCombo('trio-esencia', ['a', 'b', 'c']), idLineaCombo('trio-esencia', ['a', 'b', 'c']));
    assert.notEqual(idLineaCombo('trio-esencia', ['a', 'b', 'c']), idLineaCombo('trio-esencia', ['c', 'b', 'a']));
  });
});

describe('agregar y fusionar líneas', () => {
  test('agregar la misma línea de perfume dos veces suma la cantidad', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 2 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 3 });
    assert.equal(carrito.lineas.length, 1);
    assert.equal(carrito.lineas[0].cantidad, 5);
  });

  test('perfumes con distinto tamaño o envase quedan en líneas separadas', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'versace-eros', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'versace-eros', tamano: 50, envaseId: 'e50-1', cantidad: 1 });
    assert.equal(carrito.lineas.length, 2);
  });

  test('agregar el mismo combo con las mismas fragancias funde la línea', () => {
    let carrito = crearCarritoVacio();
    const fragancias = ['a', 'b', 'c'];
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-esencia', fragancias, cantidad: 1 });
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-esencia', fragancias, cantidad: 1 });
    assert.equal(carrito.lineas.length, 1);
    assert.equal(carrito.lineas[0].cantidad, 2);
  });

  test('no muta el carrito original (funciones puras)', () => {
    const original = crearCarritoVacio();
    agregarLineaPerfume(original, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    assert.equal(original.lineas.length, 0);
  });
});

describe('límites de cantidad (1 a 10)', () => {
  test('agregar con cantidad 0 o negativa queda en el mínimo (1)', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 0 });
    assert.equal(carrito.lineas[0].cantidad, 1);
  });

  test('agregar con cantidad mayor a 10 queda en el máximo', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 25 });
    assert.equal(carrito.lineas[0].cantidad, 10);
  });

  test('fusionar líneas no supera el máximo configurado', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 7 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 7 });
    assert.equal(carrito.lineas[0].cantidad, 10);
  });

  test('establecerCantidad respeta el máximo (8 por defecto en este caso)', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    const key = carrito.lineas[0].key;
    carrito = establecerCantidad(carrito, key, 50);
    assert.equal(carrito.lineas[0].cantidad, 10);
    carrito = establecerCantidad(carrito, key, -3);
    assert.equal(carrito.lineas[0].cantidad, 1);
  });

  test('se puede pasar un máximo distinto de 10 (config.carrito.maxCantidadPorLinea)', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 4 }, 3);
    assert.equal(carrito.lineas[0].cantidad, 3);
  });
});

describe('quitar línea y totalUnidades', () => {
  test('quitarLinea elimina solo la línea con esa clave', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'y', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    const key = carrito.lineas[0].key;
    carrito = quitarLinea(carrito, key);
    assert.equal(carrito.lineas.length, 1);
    assert.equal(carrito.lineas[0].perfumeId, 'y');
  });

  test('totalUnidades suma las cantidades de todas las líneas', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 3 });
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-esencia', fragancias: ['a', 'b'], cantidad: 2 });
    assert.equal(totalUnidades(carrito), 5);
  });
});

describe('depurarCarrito: descarta perfumes inexistentes o agotados', () => {
  const perfumesCatalogo = [
    { id: 'disponible-1', disponible: true },
    { id: 'agotado-1', disponible: false },
  ];

  test('descarta líneas de perfumes agotados o que ya no existen', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'disponible-1', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'agotado-1', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'ya-no-existe', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    const { carrito: limpio, descartadas } = depurarCarrito(carrito, perfumesCatalogo);
    assert.equal(limpio.lineas.length, 1);
    assert.equal(limpio.lineas[0].perfumeId, 'disponible-1');
    assert.equal(descartadas.length, 2);
  });

  test('no toca las líneas de combo', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-esencia', fragancias: ['a', 'b'], cantidad: 1 });
    const { carrito: limpio, descartadas } = depurarCarrito(carrito, perfumesCatalogo);
    assert.equal(limpio.lineas.length, 1);
    assert.equal(descartadas.length, 0);
  });
});

describe('persistencia con localStorage simulado', () => {
  test('guardarCarrito + cargarCarrito reconstruye las mismas líneas', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 2 });
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-esencia', fragancias: ['a', 'b'], cantidad: 1 });
    guardarCarrito(carrito);
    const recargado = cargarCarrito();
    assert.deepEqual(
      recargado.lineas.map((l) => l.key).sort(),
      carrito.lineas.map((l) => l.key).sort()
    );
    assert.equal(recargado.lineas.find((l) => l.tipo === 'perfume').cantidad, 2);
  });

  test('solo se guardan ids y cantidades, no precios', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaPerfume(carrito, { perfumeId: 'x', tamano: 30, envaseId: 'e30-1', cantidad: 1 });
    guardarCarrito(carrito);
    const crudo = JSON.parse(localStorage.getItem('eg_cart_v1'));
    assert.deepEqual(Object.keys(crudo[0]).sort(), ['cantidad', 'envaseId', 'perfumeId', 'tamano', 'tipo'].sort());
  });

  test('sin nada guardado, cargarCarrito devuelve un carrito vacío', () => {
    assert.deepEqual(cargarCarrito(), crearCarritoVacio());
  });

  test('si localStorage.getItem devuelve basura, cargarCarrito no lanza y devuelve vacío', () => {
    localStorage.setItem('eg_cart_v1', '{esto no es json');
    assert.deepEqual(cargarCarrito(), crearCarritoVacio());
  });

  test('si no hay localStorage en absoluto, guardarCarrito no lanza', () => {
    delete globalThis.localStorage;
    assert.doesNotThrow(() => guardarCarrito(crearCarritoVacio()));
  });
});

describe('escucharCambiosEntrePestanas', () => {
  test('sin `window`, devuelve una función de limpieza que no hace nada', () => {
    const limpiar = escucharCambiosEntrePestanas(() => {});
    assert.equal(typeof limpiar, 'function');
    assert.doesNotThrow(limpiar);
  });
});

describe('combos con envases (RN-07b)', () => {
  test('mismas fragancias con distintos envases son líneas distintas', () => {
    let carrito = crearCarritoVacio();
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-elegante', fragancias: ['a', 'b', 'c'], envases: ['e50-1', 'e50-1', 'e50-1'], cantidad: 1 });
    carrito = agregarLineaCombo(carrito, { comboId: 'trio-elegante', fragancias: ['a', 'b', 'c'], envases: ['e50-1', 'e50-2', 'e50-1'], cantidad: 1 });
    assert.equal(carrito.lineas.length, 2);
  });

  test('mismas fragancias y mismos envases se funden', () => {
    const datos = { comboId: 'trio-elegante', fragancias: ['a', 'b', 'c'], envases: ['e50-1', 'e50-2', 'e50-1'], cantidad: 1 };
    let carrito = agregarLineaCombo(crearCarritoVacio(), datos);
    carrito = agregarLineaCombo(carrito, datos);
    assert.equal(carrito.lineas.length, 1);
    assert.equal(carrito.lineas[0].cantidad, 2);
  });

  test('la clave sin envases conserva el formato anterior (compatibilidad con carritos guardados)', () => {
    assert.equal(idLineaCombo('trio-esencia', ['a', 'b']), 'combo:trio-esencia:a,b');
  });
});

describe('validación de respaldo al agregar combos (M08)', () => {
  const combos = [
    { id: 'trio-elegante', espacios: [50, 50, 50] },
    { id: 'trilogia', espacios: [30, 50, 100] },
  ];
  const perfumes = ['a', 'b', 'c', 'd'].map((id) => ({ id, disponible: true }));
  const envases = {
    30: [{ id: 'e30-1', incluido: true }],
    50: [{ id: 'e50-1', incluido: true }, { id: 'e50-2', incluido: false }],
    100: [{ id: 'e100-1', incluido: true }, { id: 'e100-2', incluido: false }],
  };

  beforeEach(() => registrarDatosValidacion({ combos, perfumes, envases }));

  test('acepta un combo completo, con fragancias distintas y envases del tamaño de cada espacio', () => {
    const c = agregarLineaCombo(crearCarritoVacio(), { comboId: 'trilogia', fragancias: ['a', 'b', 'c'], envases: ['e30-1', 'e50-2', 'e100-1'] });
    assert.equal(c.lineas.length, 1);
  });

  test('rechaza un combo incompleto (faltan fragancias)', () => {
    assert.throws(() => agregarLineaCombo(crearCarritoVacio(), { comboId: 'trio-elegante', fragancias: ['a', 'b'] }), /incompleto/);
    assert.throws(() => agregarLineaCombo(crearCarritoVacio(), { comboId: 'trio-elegante', fragancias: ['a', null, 'c'] }), /incompleto/);
  });

  test('rechaza fragancias repetidas', () => {
    assert.throws(() => agregarLineaCombo(crearCarritoVacio(), { comboId: 'trio-elegante', fragancias: ['a', 'a', 'b'] }), /repetidas/);
  });

  test('rechaza un envase que no corresponde al tamaño del espacio', () => {
    assert.throws(
      () => agregarLineaCombo(crearCarritoVacio(), { comboId: 'trilogia', fragancias: ['a', 'b', 'c'], envases: ['e100-1', 'e50-1', 'e100-1'] }),
      /envase-invalido/
    );
  });

  test('rechaza un combo que no existe o un perfume que no existe', () => {
    assert.throws(() => agregarLineaCombo(crearCarritoVacio(), { comboId: 'fantasma', fragancias: ['a'] }), /combo-inexistente/);
    assert.throws(() => agregarLineaCombo(crearCarritoVacio(), { comboId: 'trio-elegante', fragancias: ['a', 'b', 'zzz'] }), /perfume-invalido/);
  });
});

describe('depurarCarrito con combos (M08, M09)', () => {
  const combos = [{ id: 'trio-elegante', espacios: [50, 50, 50] }];
  const perfumes = ['a', 'b', 'c'].map((id) => ({ id, disponible: true }));
  const envases = { 50: [{ id: 'e50-1', incluido: true }, { id: 'e50-2', incluido: false }] };
  const linea = (extra) => ({ tipo: 'combo', comboId: 'trio-elegante', fragancias: ['a', 'b', 'c'], envases: [], cantidad: 1, key: 'k', ...extra });

  test('descarta los combos inválidos y los cuenta aparte', () => {
    const carrito = { lineas: [linea({ fragancias: ['a', 'b'] }), linea({ fragancias: ['a', 'a', 'b'] }), linea({ key: 'ok' })] };
    const r = depurarCarrito(carrito, perfumes, { combos, envases });
    assert.equal(r.combosDescartados.length, 2);
    assert.equal(r.carrito.lineas.length, 1);
    assert.equal(r.cambio, true);
  });

  test('migra un combo viejo sin envases asignándole el incluido de cada tamaño, sin descartarlo', () => {
    const r = depurarCarrito({ lineas: [linea()] }, perfumes, { combos, envases });
    assert.equal(r.combosDescartados.length, 0);
    assert.deepEqual(r.carrito.lineas[0].envases, ['e50-1', 'e50-1', 'e50-1']);
    assert.ok(r.carrito.lineas[0].key.endsWith(':e50-1,e50-1,e50-1'));
  });

  test('un carrito sano no cambia', () => {
    const sano = linea({ envases: ['e50-1', 'e50-2', 'e50-1'] });
    const r = depurarCarrito({ lineas: [sano] }, perfumes, { combos, envases });
    assert.equal(r.cambio, false);
  });
});

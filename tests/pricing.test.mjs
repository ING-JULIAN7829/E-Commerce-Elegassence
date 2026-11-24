import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  calcularCarrito,
  calcularAhorroCombo,
  calcularAhorroMaximoCombos,
  obtenerComposicionCombo,
  generarDescripcionCombo,
  validarSeleccionCombo,
  resolverEnvasesCombo,
  calcularSobrecostoCombo,
  envasesPendientesCombo,
} from '../src/js/core/pricing.js';

const raizProyecto = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raizDatos = path.join(raizProyecto, 'src', 'data');
const leer = (archivo) => JSON.parse(readFileSync(path.join(raizDatos, archivo), 'utf8'));

const perfumes = leer('perfumes.json');
const combos = leer('combos.json');
const envases = leer('envases.json');
const config = leer('config.json');
const datos = { perfumes, combos, envases, config };

const idTrioEsencia = 'trio-esencia';
const idTrioElegante = 'trio-elegante';
const fraganciasTrio = (comboId) => combos.find((c) => c.id === comboId).espacios.map(() => perfumes[0].id);

function lineaPerfume(tamano, cantidad, { envaseId } = {}) {
  const envase = envaseId
    ? envases[String(tamano)].find((e) => e.id === envaseId)
    : envases[String(tamano)].find((e) => e.incluido);
  return {
    key: `perfume:p:${tamano}:${envase.id}`,
    tipo: 'perfume',
    perfumeId: perfumes[0].id,
    tamano,
    envaseId: envase.id,
    cantidad,
  };
}

function lineaCombo(comboId, cantidad = 1) {
  const combo = combos.find((c) => c.id === comboId);
  return {
    key: `combo:${comboId}:x`,
    tipo: 'combo',
    comboId,
    fragancias: combo.espacios.map((_, i) => perfumes[i % perfumes.length].id),
    cantidad,
  };
}

describe('calcularCarrito — los 9 ejemplos de RN-04', () => {
  test('Bogotá · 1×30ml: no llega al mínimo, paga regular, envío por confirmar', () => {
    const r = calcularCarrito([lineaPerfume(30, 1)], 'bogota', datos);
    assert.equal(r.referencia, 25000);
    assert.equal(r.descuentoActivo, false);
    assert.equal(r.total, 35000);
    assert.equal(r.envio, 'por_confirmar');
    assert.equal(r.faltaParaMinimo, 20000);
    assert.equal(r.ahorroPotencial, 10000);
    assert.equal(r.ahorro, 0);
  });

  test('Bogotá · 2×30ml: paga 50.000, envío gratis', () => {
    const r = calcularCarrito([lineaPerfume(30, 2)], 'bogota', datos);
    assert.equal(r.referencia, 50000);
    assert.equal(r.descuentoActivo, true);
    assert.equal(r.total, 50000);
    assert.equal(r.envio, 'gratis');
  });

  test('Bogotá · 1×50ml: paga 52.000, envío por confirmar', () => {
    const r = calcularCarrito([lineaPerfume(50, 1)], 'bogota', datos);
    assert.equal(r.descuentoActivo, false);
    assert.equal(r.total, 52000);
    assert.equal(r.envio, 'por_confirmar');
  });

  test('Bogotá · 1×100ml: paga 60.000, envío gratis', () => {
    const r = calcularCarrito([lineaPerfume(100, 1)], 'bogota', datos);
    assert.equal(r.descuentoActivo, true);
    assert.equal(r.total, 60000);
    assert.equal(r.envio, 'gratis');
  });

  test('Bogotá · 1×30ml + Trío Esencia: paga 90.000, envío gratis', () => {
    const r = calcularCarrito([lineaPerfume(30, 1), lineaCombo(idTrioEsencia)], 'bogota', datos);
    assert.equal(r.referencia, 90000);
    assert.equal(r.descuentoActivo, true);
    assert.equal(r.total, 90000);
    assert.equal(r.envio, 'gratis');
  });

  test('Otra ciudad · 1×100ml: no llega al mínimo, paga 84.000, envío por confirmar', () => {
    const r = calcularCarrito([lineaPerfume(100, 1)], 'nacional', datos);
    assert.equal(r.descuentoActivo, false);
    assert.equal(r.total, 84000);
    assert.equal(r.envio, 'por_confirmar');
  });

  test('Otra ciudad · 2×100ml: paga 120.000, envío gratis', () => {
    const r = calcularCarrito([lineaPerfume(100, 2)], 'nacional', datos);
    assert.equal(r.descuentoActivo, true);
    assert.equal(r.total, 120000);
    assert.equal(r.envio, 'gratis');
  });

  test('Otra ciudad · Trío Elegante solo: paga 99.000 (precio fijo), envío por confirmar', () => {
    const r = calcularCarrito([lineaCombo(idTrioElegante)], 'nacional', datos);
    assert.equal(r.descuentoActivo, false);
    assert.equal(r.total, 99000);
    assert.equal(r.lineas[0].precioAplicado, 'fijo');
    assert.equal(r.envio, 'por_confirmar');
  });

  test('Otra ciudad · 1×100ml + Trío Esencia: paga 125.000, envío gratis', () => {
    const r = calcularCarrito([lineaPerfume(100, 1), lineaCombo(idTrioEsencia)], 'nacional', datos);
    assert.equal(r.referencia, 125000);
    assert.equal(r.descuentoActivo, true);
    assert.equal(r.total, 125000);
    assert.equal(r.envio, 'gratis');
  });
});

describe('calcularCarrito — detalle de líneas, sobrecostos y combos', () => {
  test('la línea de perfume trae nombre, detalle "tamaño ml · envase" y tachado cuando hay descuento', () => {
    const r = calcularCarrito([lineaPerfume(30, 2)], 'bogota', datos);
    const [linea] = r.lineas;
    assert.equal(linea.nombre, `Inspirado en ${perfumes[0].nombre}`);
    assert.match(linea.detalle, /^30 ml · /);
    assert.equal(linea.tachadoUnitario, 35000);
    assert.equal(linea.precioUnitario, 25000);
  });

  test('sin descuento activo no hay tachado (ya se cobra el precio regular)', () => {
    const r = calcularCarrito([lineaPerfume(30, 1)], 'bogota', datos);
    assert.equal(r.lineas[0].tachadoUnitario, null);
  });

  test('el sobrecosto de envase nunca lleva descuento y suma al total de la línea', () => {
    const envaseConSobrecosto = { ...envases['50'][1], sobrecosto: 4000 };
    const datosConSobrecosto = {
      ...datos,
      envases: { ...envases, 50: [envases['50'][0], envaseConSobrecosto] },
    };
    const linea = lineaPerfume(50, 2, { envaseId: envaseConSobrecosto.id });
    const r = calcularCarrito([linea, lineaPerfume(100, 1)], 'bogota', datosConSobrecosto);
    const lineaPerfume50 = r.lineas.find((l) => l.key.includes(':50:'));
    assert.equal(r.descuentoActivo, true);
    assert.equal(lineaPerfume50.sobrecosto, 4000);
    assert.equal(lineaPerfume50.totalLinea, (config.precios['50'].descuento + 4000) * 2);
  });

  test('la línea de combo usa el precio fijo y junta los nombres de las fragancias elegidas', () => {
    const r = calcularCarrito([lineaCombo(idTrioEsencia)], 'bogota', datos);
    const [linea] = r.lineas;
    assert.equal(linea.tipo, 'combo');
    assert.equal(linea.precioAplicado, 'fijo');
    assert.equal(linea.totalLinea, combos.find((c) => c.id === idTrioEsencia).precio);
    assert.ok(linea.detalle.includes(perfumes[0].nombre));
  });

  test('el aviso de faltante (RN-04.5) usa X = mínimo − referencia y Y = ahorro potencial', () => {
    const r = calcularCarrito([lineaPerfume(30, 1)], 'bogota', datos);
    assert.equal(r.faltaParaMinimo, config.zonas.bogota.minimoDescuentoYEnvioGratis - 25000);
    assert.equal(r.ahorroPotencial, (config.precios['30'].regular - config.precios['30'].descuento) * 1);
  });
});

describe('calcularAhorroCombo — RN-08: "por separado" a precio SIN descuento', () => {
  test('Trío Esencia: por separado 105.000 (3 × $35.000), ahorras 40.000 (38,1%); el precio final sigue en 65.000', () => {
    const combo = combos.find((c) => c.id === idTrioEsencia);
    const { porSeparado, ahorro, porcentaje, sumaConDescuento } = calcularAhorroCombo(combo, config);
    assert.equal(combo.precio, 65000);
    assert.equal(porSeparado, 105000);
    assert.equal(ahorro, 40000);
    assert.equal(porcentaje.toFixed(1), '38.1');
    assert.equal(sumaConDescuento, 75000);
  });

  test('"por separado" usa los mismos precios regulares que los perfumes sueltos (config.precios)', () => {
    for (const combo of combos) {
      const esperado = combo.espacios.reduce((suma, tamano) => suma + config.precios[String(tamano)].regular, 0);
      assert.equal(calcularAhorroCombo(combo, config).porSeparado, esperado, combo.id);
    }
  });

  test('Seis Esencias: por separado 210.000, ahorras 90.000 (42,9%)', () => {
    const combo = combos.find((c) => c.id === 'seis-esencias');
    const { porSeparado, ahorro, porcentaje } = calcularAhorroCombo(combo, config);
    assert.equal(porSeparado, 210000);
    assert.equal(ahorro, 90000);
    assert.equal(porcentaje.toFixed(1), '42.9');
  });

  test('todos los combos ahorran frente al precio regular y también frente al precio con descuento', () => {
    for (const combo of combos) {
      const { ahorro, sumaConDescuento } = calcularAhorroCombo(combo, config);
      assert.ok(ahorro > 0, `${combo.id} debería ahorrar`);
      assert.ok(combo.precio < sumaConDescuento, `${combo.id} debería costar menos que comprar con descuento`);
    }
  });

  test('"ahorra hasta N%" se calcula del mayor ahorro y se redondea hacia abajo', () => {
    assert.equal(calcularAhorroMaximoCombos(combos, config), 42);
    assert.equal(calcularAhorroMaximoCombos([], config), 0);
  });
});

describe('obtenerComposicionCombo y generarDescripcionCombo (CB-01, CB-02, IN-03)', () => {
  test('todos los espacios iguales: categoría es ese tamaño, insignia "N × tamaño ml"', () => {
    const combo = { espacios: [30, 30, 30] };
    assert.deepEqual(obtenerComposicionCombo(combo), { categoria: '30', etiqueta: '3 × 30 ml' });
    assert.equal(generarDescripcionCombo(combo), '3 fragancias distintas de 30 ml.');
  });

  test('espacios todos distintos entre sí: categoría "mezcla", sin cantidades en la insignia', () => {
    const combo = { espacios: [30, 50, 100] };
    assert.deepEqual(obtenerComposicionCombo(combo), { categoria: 'mezcla', etiqueta: '30 + 50 + 100 ml' });
    assert.equal(generarDescripcionCombo(combo), 'Una fragancia de cada tamaño, todas distintas.');
  });

  test('mezcla con un tamaño repetido: insignia y descripción muestran las cantidades', () => {
    const combo = { espacios: [50, 50, 30] };
    assert.deepEqual(obtenerComposicionCombo(combo), { categoria: 'mezcla', etiqueta: '2 × 50 + 1 × 30 ml' });
    assert.equal(generarDescripcionCombo(combo), 'Dos de 50 ml y una de 30 ml, todas distintas.');
  });

  test('coincide con los 7 combos reales de combos.json (insignias de CB-01/CB-02)', () => {
    const esperado = {
      'trio-esencia': '3 × 30 ml',
      'seis-esencias': '6 × 30 ml',
      'trio-elegante': '3 × 50 ml',
      'cuarteto-elegante': '4 × 50 ml',
      'trio-de-lujo': '3 × 100 ml',
      'trilogia-elegassence': '30 + 50 + 100 ml',
      'seleccion-elegassence': '2 × 50 + 1 × 30 ml',
    };
    for (const combo of combos) {
      assert.equal(obtenerComposicionCombo(combo).etiqueta, esperado[combo.id]);
    }
  });

  test('CA-01: el filtro "Mezcla de tamaños" deja exactamente 2 combos', () => {
    const mezcla = combos.filter((c) => obtenerComposicionCombo(c).categoria === 'mezcla');
    assert.equal(mezcla.length, 2);
  });
});

describe('validarSeleccionCombo (CB-04)', () => {
  test('con huecos vacíos, reporta "faltantes" con sus índices', () => {
    const resultado = validarSeleccionCombo([null, 'versace-eros', null]);
    assert.deepEqual(resultado, { valido: false, tipo: 'faltantes', indices: [0, 2] });
  });

  test('con una fragancia repetida, reporta "repetidas" con ambos índices', () => {
    const resultado = validarSeleccionCombo(['a', 'b', 'a']);
    assert.deepEqual(resultado, { valido: false, tipo: 'repetidas', indices: [0, 2] });
  });

  test('las faltantes se revisan antes que las repetidas', () => {
    const resultado = validarSeleccionCombo(['a', 'a', null]);
    assert.equal(resultado.tipo, 'faltantes');
  });

  test('con todas las fragancias distintas y completas, es válido', () => {
    assert.deepEqual(validarSeleccionCombo(['a', 'b', 'c']), { valido: true });
  });
});

describe('combos con envase por fragancia o igual para todas (RN-07b)', () => {
  const trio = combos.find((c) => c.id === 'trio-elegante'); // 3 × 50 ml
  const trilogia = combos.find((c) => c.id === 'trilogia-elegassence'); // 30 + 50 + 100
  const conSobrecosto = {
    ...envases,
    50: [envases['50'][0], { ...envases['50'][1], sobrecosto: 4000 }],
    100: [envases['100'][0], { ...envases['100'][1], sobrecosto: 6000 }],
  };
  const datosSobre = { ...datos, envases: conSobrecosto };
  const [inc50, extra50] = conSobrecosto['50'];
  const [inc100, extra100] = conSobrecosto['100'];
  const fragancias = (combo) => combo.espacios.map((_, i) => perfumes[i].id);

  test('sin envases elegidos se usa el envase incluido de cada tamaño (sin sobrecosto)', () => {
    const envs = resolverEnvasesCombo(trilogia, undefined, conSobrecosto);
    assert.deepEqual(envs.map((e) => e.id), [envases['30'][0].id, inc50.id, inc100.id]);
    assert.equal(calcularSobrecostoCombo(trilogia, undefined, conSobrecosto), 0);
  });

  test('el mismo envase para todos: 3 × 50 ml con el envase no incluido suma 3 sobrecostos', () => {
    const ids = [extra50.id, extra50.id, extra50.id];
    assert.equal(calcularSobrecostoCombo(trio, ids, conSobrecosto), 12000);
  });

  test('envase por fragancia: cada espacio suma solo su propio sobrecosto', () => {
    const ids = [extra50.id, inc50.id, extra50.id];
    assert.equal(calcularSobrecostoCombo(trio, ids, conSobrecosto), 8000);
  });

  test('un id de envase de otro tamaño se ignora y cae al incluido', () => {
    const envs = resolverEnvasesCombo(trio, [extra100.id, inc50.id, inc50.id], conSobrecosto);
    assert.equal(envs[0].id, inc50.id);
    assert.equal(envs[0].sobrecosto, 0);
  });

  test('la línea suma los sobrecostos al precio fijo y la referencia también los cuenta', () => {
    const linea = { key: 'c', tipo: 'combo', comboId: trilogia.id, fragancias: fragancias(trilogia), envases: [envases['30'][0].id, extra50.id, extra100.id], cantidad: 2 };
    const r = calcularCarrito([linea], 'bogota', datosSobre);
    const [l] = r.lineas;
    assert.equal(l.precioAplicado, 'fijo');
    assert.equal(l.precioUnitario, trilogia.precio);
    assert.equal(l.sobrecosto, 10000);
    assert.equal(l.totalLinea, (trilogia.precio + 10000) * 2);
    assert.equal(r.referencia, (trilogia.precio + 10000) * 2);
    assert.equal(l.envases.length, 3);
    assert.match(l.detalle, new RegExp(`\(${extra50.nombre}\)`));
  });

  test('una línea antigua sin `envases` sigue calculándose con los envases incluidos', () => {
    const linea = { key: 'old', tipo: 'combo', comboId: trio.id, fragancias: fragancias(trio), cantidad: 1 };
    const r = calcularCarrito([linea], 'bogota', datosSobre);
    assert.equal(r.lineas[0].totalLinea, trio.precio);
  });
});

describe('combo incompleto: falta elegir envases (RN-07b)', () => {
  const trio = combos.find((c) => c.id === 'trio-elegante'); // 3 × 50 ml (2 envases posibles)
  const treinta = combos.find((c) => c.id === 'trio-esencia'); // 3 × 30 ml (1 envase)
  const trilogia = combos.find((c) => c.id === 'trilogia-elegassence'); // 30 + 50 + 100
  const fr = (combo) => combo.espacios.map((_, i) => perfumes[i].id);
  const linea = (combo, extra = {}) => ({ key: `k-${combo.id}`, tipo: 'combo', comboId: combo.id, fragancias: fr(combo), cantidad: 1, ...extra });

  test('sin envases elegidos, todos los espacios de un combo quedan pendientes', () => {
    assert.deepEqual(envasesPendientesCombo(trio, [], envases), [0, 1, 2]);
    assert.deepEqual(envasesPendientesCombo(trilogia, undefined, envases), [0, 1, 2]);
  });

  test('un combo de solo 30 ml (un único envase) también exige elegir el envase de cada fragancia', () => {
    assert.deepEqual(envasesPendientesCombo(treinta, [], envases), [0, 1, 2]);
    assert.deepEqual(envasesPendientesCombo(treinta, Array(3).fill(envases['30'][0].id), envases), []);
  });

  test('con todos los envases elegidos ya no hay pendientes', () => {
    assert.deepEqual(envasesPendientesCombo(trio, [envases['50'][0].id, envases['50'][1].id, envases['50'][0].id], envases), []);
  });

  test('un id de otro tamaño no cuenta como elegido', () => {
    assert.deepEqual(envasesPendientesCombo(trio, [envases['100'][0].id, envases['50'][0].id, envases['50'][0].id], envases), [0]);
  });

  test('calcularCarrito marca la línea incompleta y la lista en combosIncompletos', () => {
    const r = calcularCarrito([linea(trio), linea(treinta)], 'bogota', datos);
    assert.deepEqual(r.combosIncompletos, [`k-${trio.id}`, `k-${treinta.id}`]);
    assert.equal(r.lineas[0].incompleto, true);
    assert.equal(r.lineas[0].pendientes, 3);
    assert.equal(r.lineas[1].incompleto, true);
  });

  test('el detalle no nombra ningún envase mientras el cliente no lo haya elegido', () => {
    const r = calcularCarrito([linea(treinta), linea(trio)], 'bogota', datos);
    assert.ok(!r.lineas[0].detalle.includes('('));
    assert.ok(!r.lineas[1].detalle.includes('('));
  });

  test('completo: el detalle nombra el envase elegido y combosIncompletos queda vacío', () => {
    const e = [envases['50'][1].id, envases['50'][1].id, envases['50'][1].id];
    const r = calcularCarrito([linea(trio, { envases: e })], 'bogota', datos);
    assert.deepEqual(r.combosIncompletos, []);
    assert.ok(r.lineas[0].detalle.includes(`(${envases['50'][1].nombre})`));
  });
});

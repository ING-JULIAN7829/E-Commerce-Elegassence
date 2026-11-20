import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { calcularCarrito, calcularAhorroCombo } from '../src/js/core/pricing.js';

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
    assert.equal(linea.nombre, perfumes[0].nombre);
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

describe('calcularAhorroCombo — RN-08, redondeo a un decimal', () => {
  test('Trío Esencia: por separado 75.000, ahorras 10.000 (13,3%)', () => {
    const combo = combos.find((c) => c.id === idTrioEsencia);
    const { porSeparado, ahorro, porcentaje } = calcularAhorroCombo(combo, config);
    assert.equal(porSeparado, 75000);
    assert.equal(ahorro, 10000);
    assert.equal(porcentaje.toFixed(1), '13.3');
  });

  test('todos los combos de combos.json ahorran más de 0 frente a comprar por separado', () => {
    for (const combo of combos) {
      const { ahorro } = calcularAhorroCombo(combo, config);
      assert.ok(ahorro > 0, `${combo.id} debería ahorrar`);
    }
  });
});

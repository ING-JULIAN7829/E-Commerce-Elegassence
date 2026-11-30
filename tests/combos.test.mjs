import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { listaDeCombos, nombreCombo, buscarComboPorSlug, fechaBogota, ahorroDeCombo } from '../src/js/core/combos.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const archivo = JSON.parse(readFileSync(path.join(raiz, 'src', 'data', 'combos.json'), 'utf8'));
const combos = listaDeCombos(archivo);
const trio = combos.find((c) => c.id === 'trio-esencia');

describe('nombreCombo (M11)', () => {
  test('en diciembre muestra el nombre de temporada', () => {
    assert.equal(nombreCombo(trio, new Date('2026-12-15T12:00:00-05:00')), 'Aguinaldo');
  });
  test('el último día de la temporada (hora de Bogotá) todavía rige', () => {
    assert.equal(nombreCombo(trio, new Date('2026-12-31T23:30:00-05:00')), 'Aguinaldo');
  });
  test('el 1 de enero vuelve al nombre de marca sin otro deploy', () => {
    assert.equal(nombreCombo(trio, new Date('2027-01-01T00:30:00-05:00')), 'Trío Esencia');
  });
  test('con activa:false siempre es el nombre de marca', () => {
    const apagado = { ...trio, temporada: { ...trio.temporada, activa: false } };
    assert.equal(nombreCombo(apagado, new Date('2026-12-15T12:00:00-05:00')), 'Trío Esencia');
  });
  test('con "hasta" en el pasado vuelve al nombre de marca', () => {
    const vencido = { ...trio, temporada: { ...trio.temporada, hasta: '2026-01-01' } };
    assert.equal(nombreCombo(vencido, new Date('2026-12-15T12:00:00-05:00')), 'Trío Esencia');
  });
  test('la fecha se toma en Bogotá, no en UTC', () => {
    assert.equal(fechaBogota(new Date('2027-01-01T03:00:00Z')), '2026-12-31');
  });
});

describe('combos.json (M11)', () => {
  test('trae los 7 combos del documento, en orden', () => {
    assert.deepEqual(
      combos.map((c) => c.id),
      ['trio-esencia', 'seis-esencias', 'trio-elegante', 'cuarteto-elegante', 'trio-de-lujo', 'trilogia-elegassence', 'seleccion-elegassence']
    );
  });
  test('sirve el slug de temporada y el de marca', () => {
    assert.equal(buscarComboPorSlug(combos, 'nochebuena').id, 'trio-elegante');
    assert.equal(buscarComboPorSlug(combos, 'trio-elegante').id, 'trio-elegante');
    assert.equal(buscarComboPorSlug(combos, 'no-existe'), null);
  });
  test('el ahorro se calcula (porSeparado - precio) y solo Amigo Secreto lleva línea extra', () => {
    assert.equal(ahorroDeCombo(combos.find((c) => c.id === 'seis-esencias')), 30000);
    assert.deepEqual(combos.filter((c) => c.lineaExtra).map((c) => c.id), ['seis-esencias']);
  });
  test('no hay costos ni ganancias en el archivo público', () => {
    assert.doesNotMatch(JSON.stringify(archivo).toLowerCase(), /ganancia|costo|margen/);
  });
});

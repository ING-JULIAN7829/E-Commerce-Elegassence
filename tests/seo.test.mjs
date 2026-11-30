import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generarDescripcion } from '../scripts/build.mjs';
import { buscarPalabrasProhibidas } from '../scripts/validate-data.mjs';

const perfumes = JSON.parse(readFileSync(new URL('../src/data/perfumes.json', import.meta.url), 'utf8'));

test('cada perfume tiene un párrafo propio, sin oraciones repetidas entre páginas', () => {
  const vistas = new Map();
  for (const perfume of perfumes) {
    const texto = generarDescripcion(perfume);
    assert.ok(texto.length > 80, `${perfume.id}: párrafo muy corto`);
    for (const oracion of texto.split(/(?<=\.)\s+/)) {
      assert.ok(!vistas.has(oracion), `"${oracion}" se repite en ${vistas.get(oracion)} y ${perfume.id}`);
      vistas.set(oracion, perfume.id);
    }
  }
});

test('los párrafos de perfume no usan palabras prohibidas', () => {
  const prohibidas = /r[eé]plica|imitaci[oó]n|copia|gen[eé]rico|falso|clon|más vendidos|bajo pedido/i;
  for (const perfume of perfumes) {
    const texto = generarDescripcion(perfume);
    assert.deepEqual(buscarPalabrasProhibidas(texto, perfume.id), []);
    assert.ok(!prohibidas.test(texto), `${perfume.id}: ${texto}`);
  }
});

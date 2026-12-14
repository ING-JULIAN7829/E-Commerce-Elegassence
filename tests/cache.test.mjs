import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const toml = readFileSync(path.join(raiz, 'netlify.toml'), 'utf8');

function cacheControl(ruta) {
  const bloque = toml.split('[[headers]]').find((b) => b.includes(`for = "${ruta}"`));
  return bloque?.match(/Cache-Control = "([^"]+)"/)?.[1];
}

// Los módulos JS no llevan huella en el nombre: si se cachean con max-age > 0, tras un deploy el navegador
// mezcla módulos viejos con nuevos y el import falla (p. ej. la lista de ciudades del checkout quedó vacía).
test('JS y datos se revalidan siempre (max-age=0), porque no tienen huella en el nombre', () => {
  for (const ruta of ['/js/*', '/data/*']) {
    assert.match(cacheControl(ruta) ?? '', /max-age=0/, `${ruta} debe usar max-age=0`);
    assert.match(cacheControl(ruta) ?? '', /must-revalidate/);
  }
});

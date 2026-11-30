import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { htmlImagen, rutaBase, rutasDeFormatos } from '../src/js/core/imagen.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('imágenes con respaldo de formatos (QA-02)', () => {
  test('rutaBase y rutasDeFormatos derivan los 3 formatos de una ruta', () => {
    assert.equal(rutaBase('img/combos/trio-esencia.webp'), 'img/combos/trio-esencia');
    assert.deepEqual(rutasDeFormatos('img/combos/trio-esencia.webp'), {
      avif: 'img/combos/trio-esencia.avif',
      webp: 'img/combos/trio-esencia.webp',
      jpg: 'img/combos/trio-esencia.jpg',
    });
  });

  test('htmlImagen genera <picture> con AVIF, WebP y JPG de respaldo, en ese orden', () => {
    const html = htmlImagen({ ruta: 'img/envases/envase-50-ebano.webp', alt: 'Envase Ébano', width: 896, height: 1200, clase: 'detalle-envase__foto' });
    const iAvif = html.indexOf('image/avif');
    const iWebp = html.indexOf('image/webp');
    const iImg = html.indexOf('<img');
    assert.ok(iAvif > 0 && iAvif < iWebp && iWebp < iImg);
    assert.ok(html.includes('srcset="/img/envases/envase-50-ebano.avif"'));
    assert.ok(html.includes('srcset="/img/envases/envase-50-ebano.webp"'));
    assert.ok(html.includes('src="/img/envases/envase-50-ebano.jpg"'));
    assert.ok(html.includes('class="detalle-envase__foto"'));
    assert.ok(html.includes('width="896"') && html.includes('height="1200"'));
    assert.ok(html.includes('loading="lazy"'));
  });

  test('con `anchos` usa srcset por formato (el mayor lleva el nombre base)', () => {
    const html = htmlImagen({ ruta: 'img/hero/combos.webp', anchos: [640, 1280, 1920], sizes: '100vw' });
    assert.ok(html.includes('srcset="/img/hero/combos-640.avif 640w, /img/hero/combos-1280.avif 1280w, /img/hero/combos.avif 1920w"'));
    assert.ok(html.includes('/img/hero/combos-640.jpg 640w, /img/hero/combos-1280.jpg 1280w, /img/hero/combos.jpg 1920w'));
  });

  test('la imagen principal puede ser eager con prioridad alta (sin lazy)', () => {
    const html = htmlImagen({ ruta: 'img/a.webp', cargar: 'eager', prioridad: 'high' });
    assert.ok(!html.includes('loading="lazy"'));
    assert.ok(html.includes('fetchpriority="high"'));
  });

  test('el alt se escapa', () => {
    assert.ok(htmlImagen({ ruta: 'img/a.webp', alt: 'Frasco "Ébano" <3' }).includes('alt="Frasco &quot;Ébano&quot; &lt;3"'));
  });

  test('toda imagen de src/img existe en AVIF, WebP y JPG (menos logo.jpg y las de og/)', () => {
    const grupos = new Map();
    const recorrer = (dir) => {
      for (const nombre of readdirSync(dir)) {
        const ruta = path.join(dir, nombre);
        if (statSync(ruta).isDirectory()) {
          if (nombre !== 'og') recorrer(ruta); // og/: solo JPG, para compartir en redes
        } else if (/\.(avif|webp|jpe?g|png)$/i.test(nombre) && nombre !== 'logo.jpg') {
          const base = ruta.replace(/\.(avif|webp|jpe?g|png)$/i, '');
          grupos.set(base, (grupos.get(base) ?? new Set()).add(path.extname(nombre).slice(1).toLowerCase().replace('jpeg', 'jpg')));
        }
      }
    };
    recorrer(path.join(raiz, 'src', 'img'));
    assert.ok(grupos.size > 0);
    for (const [base, formatos] of grupos) {
      for (const f of ['avif', 'webp', 'jpg']) assert.ok(formatos.has(f), `${path.relative(raiz, base)} no tiene .${f}`);
    }
  });

  test('las imágenes que citan los datos existen en los 3 formatos', () => {
    const envases = JSON.parse(readFileSync(path.join(raiz, 'src', 'data', 'envases.json'), 'utf8'));
    const config = JSON.parse(readFileSync(path.join(raiz, 'src', 'data', 'config.json'), 'utf8'));
    const rutas = [...Object.values(envases).flat().map((e) => e.imagen), ...config.imagenesPerfumeDefecto].filter(Boolean);
    for (const ruta of rutas) {
      for (const f of Object.values(rutasDeFormatos(ruta))) assert.ok(existsSync(path.join(raiz, 'src', f)), `${f} no existe`);
    }
  });
});

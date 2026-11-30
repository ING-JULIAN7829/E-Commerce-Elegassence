// Inventario de src/img (M13): archivo, formato, peso y dimensiones. Sin dependencias.
// Uso: node scripts/inventario-imagenes.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'img');

function dimensiones(buf, ext) {
  try {
    if (ext === 'jpg') {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i += 1; continue; }
        const marcador = buf[i + 1];
        const largo = buf.readUInt16BE(i + 2);
        if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
          return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
        }
        i += 2 + largo;
      }
    } else if (ext === 'webp') {
      const tipo = buf.toString('ascii', 12, 16);
      if (tipo === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
      if (tipo === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
      if (tipo === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1];
      }
    } else if (ext === 'avif') {
      const i = buf.indexOf('ispe');
      if (i > 0) return [buf.readUInt32BE(i + 8), buf.readUInt32BE(i + 12)];
    }
  } catch {
    /* sin dimensiones */
  }
  return null;
}

const filas = [];
const recorrer = (dir) => {
  for (const nombre of readdirSync(dir).sort()) {
    const ruta = path.join(dir, nombre);
    if (statSync(ruta).isDirectory()) { recorrer(ruta); continue; }
    const ext = path.extname(nombre).slice(1).toLowerCase().replace('jpeg', 'jpg');
    if (!['avif', 'webp', 'jpg', 'png'].includes(ext)) continue;
    const buf = readFileSync(ruta);
    const d = dimensiones(buf, ext);
    filas.push({ archivo: path.relative(RAIZ, ruta).split(path.sep).join('/'), formato: ext, kb: +(buf.length / 1024).toFixed(1), dimensiones: d ? `${d[0]}×${d[1]}` : '?' });
  }
};
recorrer(RAIZ);
console.table(filas);
console.log(`Total: ${filas.length} archivos, ${(filas.reduce((s, f) => s + f.kb, 0) / 1024).toFixed(2)} MB`);

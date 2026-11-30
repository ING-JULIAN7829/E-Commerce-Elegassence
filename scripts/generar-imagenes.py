#!/usr/bin/env python3
"""Genera las 3 variantes de cada imagen del sitio: AVIF (la más liviana), WebP y JPG (respaldo).

El sitio las sirve con <picture>: el navegador usa la primera que entienda (AVIF > WebP > JPG).
Por eso CADA imagen debe existir en los 3 formatos con el mismo nombre; el build lo valida.

Requiere Python 3 y Pillow con soporte AVIF (pip install --upgrade pillow). Es una herramienta
de desarrollo: el sitio y el build siguen sin dependencias.

Uso:
  python scripts/generar-imagenes.py --todo
      Regenera las imágenes conocidas (hero, combos, envases) desde design/fuentes y src/img.
  python scripts/generar-imagenes.py ORIGEN DESTINO_SIN_EXTENSION [--ancho 1000]
      Una imagen:  python scripts/generar-imagenes.py ~/Downloads/foto.jpg src/img/perfumes/versace-eros-1 --ancho 1000
  python scripts/generar-imagenes.py ORIGEN DESTINO_SIN_EXTENSION --anchos 640,1280,1920
      Varias medidas (srcset): crea DESTINO-640.*, DESTINO-1280.* y DESTINO.* (la más grande).
"""
import argparse
import os
import sys

from PIL import Image, features

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CALIDAD = {'avif': 52, 'webp': 80, 'jpg': 80}

# Imágenes conocidas: (origen relativo a la raíz, destino sin extensión, anchos)
TODO = [
    ('design/fuentes/hero/ImagenHero.jpg', 'src/img/hero/combos', [640, 1280, 1920]),
    ('design/fuentes/combos/TrioEsencia.jpg', 'src/img/combos/trio-esencia', [1000]),
    ('design/fuentes/combos/SeisEsencias.jpg', 'src/img/combos/seis-esencias', [1000]),
    ('design/fuentes/combos/TrilogiaElegassence.jpg', 'src/img/combos/trilogia-elegassence', [1000]),
    ('design/fuentes/combos/TrioElegante.jpg', 'src/img/combos/trio-elegante', [1000]),
    ('design/fuentes/combos/CuartetoElegante.jpg', 'src/img/combos/cuarteto-elegante', [1000]),
    ('design/fuentes/combos/TrioDeLujo.jpg', 'src/img/combos/trio-de-lujo', [1000]),
    ('design/fuentes/combos/SeleccionElegassence.jpg', 'src/img/combos/seleccion-elegassence', [1000]),
]
# Envases: solo existía el WebP; se generan el AVIF y el JPG a partir de él.
for nombre in ['envase-30-cristal', 'envase-50-ebano', 'envase-50-esfera', 'envase-100-azabache', 'envase-100-bruma']:
    TODO.append((f'src/img/envases/{nombre}.webp', f'src/img/envases/{nombre}', [None]))


def guardar(imagen, destino, formato):
    if formato == 'avif':
        imagen.save(destino, 'AVIF', quality=CALIDAD['avif'], speed=4)
    elif formato == 'webp':
        imagen.save(destino, 'WEBP', quality=CALIDAD['webp'], method=6)
    else:
        imagen.convert('RGB').save(destino, 'JPEG', quality=CALIDAD['jpg'], optimize=True, progressive=True, subsampling=2)


def generar(origen, destino_base, anchos):
    origen_abs = os.path.abspath(origen)
    imagen = Image.open(origen_abs)
    imagen.load()
    if imagen.mode not in ('RGB', 'RGBA'):
        imagen = imagen.convert('RGB')
    ancho0, alto0 = imagen.size
    anchos = [a for a in anchos if a] or [ancho0]
    mayor = max(anchos)
    os.makedirs(os.path.dirname(os.path.abspath(destino_base)), exist_ok=True)
    for ancho in sorted(anchos):
        w = min(ancho, ancho0)  # nunca se agranda
        h = round(alto0 * w / ancho0)
        redim = imagen if w == ancho0 else imagen.resize((w, h), Image.LANCZOS)
        sufijo = '' if ancho == mayor else f'-{ancho}'
        for formato in ('avif', 'webp', 'jpg'):
            destino = f'{destino_base}{sufijo}.{formato}'
            if os.path.abspath(destino) == origen_abs:
                continue  # no se pisa la imagen de origen
            guardar(redim, destino, formato)
            print(f'  {os.path.relpath(destino, RAIZ)}  {w}x{h}  {os.path.getsize(destino) // 1024} KB')


def main():
    if not features.check('avif'):
        sys.exit('Tu Pillow no soporta AVIF. Actualiza: pip install --upgrade pillow')
    parser = argparse.ArgumentParser(description='Genera AVIF + WebP + JPG de una imagen.')
    parser.add_argument('origen', nargs='?')
    parser.add_argument('destino', nargs='?', help='ruta de salida SIN extensión')
    parser.add_argument('--ancho', type=int, help='ancho máximo (una sola medida)')
    parser.add_argument('--anchos', help='varias medidas separadas por coma, p. ej. 640,1280,1920')
    parser.add_argument('--todo', action='store_true', help='regenera las imágenes conocidas del sitio')
    args = parser.parse_args()

    if args.todo:
        for origen, destino, anchos in TODO:
            print(origen)
            generar(os.path.join(RAIZ, origen), os.path.join(RAIZ, destino), anchos)
        return
    if not args.origen or not args.destino:
        parser.error('indica ORIGEN y DESTINO (sin extensión), o usa --todo')
    anchos = [int(a) for a in args.anchos.split(',')] if args.anchos else [args.ancho]
    generar(args.origen, args.destino, anchos)


if __name__ == '__main__':
    main()

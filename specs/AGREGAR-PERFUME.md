# Cómo agregar (o quitar) un perfume

No hay que tocar código: el catálogo, las páginas de detalle, el sitemap, la paginación y los conteos salen de `src/data/perfumes.json`.

## Agregar
1. Copia el último objeto de `src/data/perfumes.json` y cambia sus campos (formato en `02-datos.md`):
   - `id`: texto único en minúsculas y con guiones; es la URL (`/perfume/{id}/`).
   - `genero`: `masculina`, `femenina` o `unisex`.
   - `aromas`: al menos uno de `dulce`, `floral`, `amaderado`, `fresco`, `especiado`.
   - `orden`: número único; define el orden del catálogo.
   - `disponible`: `true` (con `false` se muestra "Agotado").
2. Pon las fotos en `src/img/perfumes/` con el nombre `{id}-1.webp` a `{id}-4.webp` (la 1 es la principal). Sin fotos se pinta un marcador.
3. Copia el mismo archivo a `specs/data/perfumes.json` (los specs guardan una copia).
4. Corre `npm run validate`, `npm test` y `npm run build`. El build genera la página nueva y la agrega al sitemap.

## Quitar
Borra su objeto de `perfumes.json` (ambas copias). Si estaba en `config.recomendados` o en un combo, el validador lo avisa como error.

## Lo que NO cambia
No hay números fijos de perfumes ni de género en el validador ni en las pruebas. Si agregas uno nuevo, el contador "Mostrando 1–12 de N", las páginas del catálogo y el sitemap se ajustan solos.

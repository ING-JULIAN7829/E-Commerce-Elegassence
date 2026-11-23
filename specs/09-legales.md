# 09 · Páginas legales

Dos páginas estáticas, con el mismo encabezado y pie. El texto final está en `contenido/`. El build lo convierte de markdown a HTML (títulos, párrafos, listas, enlaces).

## LE-01 Política de tratamiento de datos
- URL: `/politica-de-datos/`. Fuente: `contenido/politica-de-datos.md`.
- Enlaces desde: casilla del checkout, pie ("Política de privacidad" y "Política de datos").
- La versión (`config.politicas.datosVersion`, hoy `2026-11-v1`) se incluye en cada pedido como `consentimiento.version`.
- Vigencia: indefinida desde el día de lanzamiento (25 de noviembre de 2026); cada cambio lleva versión y fecha nuevas. **Regla de cambios:** al editar `contenido/politica-de-datos.md` se sube `datosVersion` en `config.json` y la línea "Versión · Última actualización" del texto en el mismo commit. `npm run validate` falla si el texto no contiene el valor de `datosVersion`. Si el lanzamiento se mueve de día, se cambia la fecha "Vigente desde" y "Última actualización".
- Indexable. Título: "Política de tratamiento de datos · Elegassence".

## LE-02 Cambios y entregas
- URL: `/cambios-y-entregas/`. Fuente: `contenido/cambios-y-entregas.md`.
- Enlaces desde: pie ("Cambios y entregas"), checkout ("política de cambios y entregas") y la página de detalle (nota corta bajo el botón de WhatsApp: "No hay cambios de producto. Consulta la política de cambios y entregas.").
- Indexable. Título: "Cambios y entregas · Elegassence".

## Criterios
- Ambas páginas existen, se ven bien en móvil y desktop, tienen una sola `<h1>` y pasan Lighthouse ≥ 95 en accesibilidad y SEO.
- Los números de WhatsApp salen de `config.whatsapp`; si cambian en el config, cambian en las páginas.
- No quedan textos entre `<!-- CONFIRMAR -->`; si aparece alguno, se lista en `PENDIENTES.md`.

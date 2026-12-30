---
paths:
  - "servidor/**"
  - "functions/**"
  - "dia.js"
  - "ranking.js"
  - "test-reglas.js"
---

# Servidor

- D1: 100.000 filas escritas al día y cada fila de preguntas cuenta doble. Subir solo lo que cambia; nunca borrar todo y meter todo.
- Una tabla nueva con `pid` se añade a `scripts/borrar.mjs`.
- En `schema.sql`, nada detrás del índice de temas: la prueba de lecturas rehace las tres últimas órdenes.
- Los productos de la Comunidad de Madrid llevan `bcm-` delante.
- Si un despliegue se cuelga, lanzar `servidor.yml` desde `main`; «rerun» despliega el commit viejo.
- Nunca el proxy de Cloudflare en `@` ni en `www`.

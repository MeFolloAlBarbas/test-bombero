---
paths:
  - "tests/**"
  - ".github/workflows/pruebas.yml"
---

# Pruebas

- Una prueba ejecuta algo. Comparar trozos del código fuente, solo para proteger el despliegue, la cuota o los pagos.
- El servidor de verdad en una prueba: `tests/servidor-prueba.js` (base de datos en memoria y sesiones firmadas) y, en el navegador, `navegador/servidor.mjs` (Hoy de la Comunidad). El Hoy del Ayuntamiento del navegador es simulado (`hoy-simulado.mjs`) y `hoy-simulado.test.js` lo compara con el de verdad.
- `web.mjs`: esperar a que las cosas estén en su sitio (`waitForSelector`, `quieto()`), nunca un tiempo fijo. Un paso nuevo, en la parte más corta (`PARTE=1` a `12`).
- Enteras, mejor en GitHub: `gh workflow run pruebas.yml --ref <rama>`, unos 3 minutos.

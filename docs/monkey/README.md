# Monkey — integración y desarrollo

Monkey se ha integrado en Test Bombero Madrid como sustituto del acceso **Glosario dentro de Laboratorio**. Laboratorio permanece intacto y se conservan Fallos, Parecidos, Erratas, Normas, `glosario.json` y las funciones de glosario usadas en preguntas.

## Estado

Consulta [`STATUS.md`](./STATUS.md) para el estado verificado, pruebas ejecutadas y bloqueos pendientes. El código integrado no debe considerarse V1 final hasta resolver la decodificación Zstandard en navegador y completar las pruebas reales en Chrome/Android y con colecciones Anki reales.

## Desarrollo

Requiere Node.js 22 o superior para ejecutar las pruebas:

```bash
npm run check
npm test
```

Harness manual de navegador: `tests/browser-harness.html`.

## Módulos

- `monkey/main.js`: interfaz y ciclo de estudio.
- `monkey/anki-import.js`: análisis e importación de `.apkg` y `.colpkg`.
- `monkey/anki-worker.js`: análisis del paquete en un Web Worker modular.
- `monkey/sqlite-reader.js`: lector SQLite local.
- `monkey/zip-reader.js`: lectura ZIP, límites y CRC32.
- `monkey/core.js`: algoritmo, pasos y calendario.
- `monkey/planner.js`: capacidad, límites y carga diaria.
- `monkey/storage.js`: IndexedDB, OPFS, operaciones atómicas y bloqueo de perfil.
- `monkey/backup.js`: copia `.monkey`, comprobación y restauración.
- `monkey/search.js`: parser de consultas.

La especificación completa está en [`MASTER.md`](./MASTER.md), y los documentos numerados `00`–`10` la descomponen por módulos. Los resultados reproducibles están en [`TEST-REPORT.md`](./TEST-REPORT.md).

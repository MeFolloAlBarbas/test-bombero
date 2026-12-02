<!-- Extracted verbatim from the master specification, lines 182-274. -->

## 5. Importación de colecciones de Anki

Monkey importa `.apkg` y `.colpkg` conservando estructura y contenido completos.

### 5.1. Qué se conserva y qué no

**Se conserva:** mazos, submazos y jerarquía; notas, tarjetas y campos; tipos de nota y plantillas (básicas, inversas, cloze); etiquetas y etiquetas anidadas; relaciones nota-tarjeta; HTML, CSS y formato; imágenes, audio, vídeo y cualquier otro archivo; referencias entre tarjetas, notas y archivos. No limitarse al texto visible: conservar lo necesario para generar las tarjetas.

**No se importa:** historial de repasos, intervalos, programación, parámetros ni opciones del algoritmo de Anki. Monkey empieza el progreso con su propio algoritmo.

### 5.1.1. Formatos de exportación de Anki

| Formato | Base de datos | Manifiesto de medios | Detección |
| --- | --- | --- | --- |
| Moderno | `collection.anki21b` (SQLite comprimido con Zstandard) | `media` en Protocol Buffers; medios con la codificación del formato moderno | Archivo `meta` (Protocol Buffers) con la versión |
| Heredado | `collection.anki21` o `collection.anki2` | `media` en JSON | Sin `meta`; por los archivos internos presentes |

- Si existe `meta`, leer su versión y elegir el archivo principal correspondiente. No asumir que `collection.anki2` es la base principal si existe una posterior.
- No inferir el formato por la extensión exterior.
- Extensiones: `.apkg` (mazos), `.colpkg` (colección completa), `collection.apkg` (paquete de colección heredado).
- **`.colpkg`:** se importa por defecto como colección nueva, mediante staging. La fusión con la colección activa solo se hace por decisión expresa del usuario, con el mismo informe de reconciliación de 5.4.
- Probar con exportaciones de la versión actual de Anki, con y sin la opción de compatibilidad con versiones antiguas, y registrar qué versiones de Anki generaron las colecciones de prueba.

### 5.2. Identidad estable

Conservar cuando existan: ID original de nota y tarjeta, GUID de nota, identificador de plantilla, ordinal e índice cloze. Asignar a cada elemento un UUID interno persistente en la primera importación.

Distinguir identidad, huella de contenido (SHA-256, para detectar cambios) y procedencia (identificador de colección de origen). Nunca usar el hash como identidad: una tarjeta modificada conserva identidad y progreso.

### 5.3. Reimportación y reconciliación

Orden de identificación:

1. GUID de nota de origen y correspondencia de tarjeta.
2. ID original de tarjeta y nota, si se mantienen.
3. Nota + plantilla, ordinal o índice cloze.
4. Huella de contenido solo como pista, nunca como identificación suficiente si hay varias coincidencias.

Sin correspondencia inequívoca: marcar como ambiguo y pedir resolución. No fusionar por aproximación.

Clasificar: nuevas, sin cambios, actualizadas, modificadas, duplicadas, desaparecidas, conflictos y ambiguas. No duplicar por reimportar el mismo archivo. Conservar el progreso si el cambio es compatible. No eliminar automáticamente las desaparecidas: informar y dejar decidir. Las eliminaciones se registran como tombstones (14.11).

### 5.4. Notas y tarjetas generadas

- Conservar las notas que no generan ninguna tarjeta.
- Si una edición de campos o plantillas genera tarjetas nuevas, asignarles identidad estable e iniciarlas como nuevas.
- Si una edición hace desaparecer tarjetas generadas antes, conservar su identidad, historial y progreso en estado huérfano. No borrarlas automáticamente.

### 5.5. Compatibilidad de representación

Representar las tarjetas de la forma más fiel posible dentro del aislamiento del apartado 17. Elaborar una matriz con tres estados:

- **Compatible:** reproducción completa.
- **Parcial:** contenido conservado, comportamiento limitado.
- **No compatible:** contenido conservado, no reproducible.

Evaluar como mínimo: HTML, CSS, referencias entre campos, `{{FrontSide}}`, cloze, inversas, `{{type:Campo}}`, recursos locales, imagen, audio, vídeo, JavaScript de plantilla, scripts específicos de Anki y funciones que dependan de recursos externos.

No eliminar silenciosamente código, campos, plantillas ni medios. Generar un informe de importación con lo compatible, parcial y no compatible.

### 5.6. Procesamiento

La importación debe: comprobar antes el espacio, procesar por bloques, mostrar progreso, permitir cancelar y reanudar cuando sea viable, controlar errores de lectura y escritura, no bloquear la interfaz y verificar la integridad antes de terminar. Análisis, lectura de SQLite, descompresión, extracción e indexación en Web Workers.

### 5.7. Importación en dos fases

**Preparación:** leer y analizar; comprobar integridad del ZIP y de la base; calcular tamaños comprimidos y descomprimidos; detectar rutas anómalas, duplicados, Zip Slip y descompresión abusiva; comprobar espacio; crear zona temporal; extraer sin tocar la colección activa; guardar archivos con nombres internos generados por Monkey; calcular hashes; indexar y verificar notas, tarjetas, referencias y medios.

**Activación:** comprobar que todo está escrito; verificar hashes y relaciones; confirmar que no hay referencias rotas; comprobar que la colección nueva se lee; cambiar el puntero `activeGeneration` en una transacción corta de IndexedDB; mantener la generación anterior para recuperación.

OPFS no comparte transacción con IndexedDB: escribir y cerrar los archivos, releerlos y verificar sus hashes antes de cambiar el puntero.

### 5.7.1. Estados persistentes de la importación

`ANALYZING` → `STAGING` → `VERIFYING` → `READY_TO_ACTIVATE` → `ACTIVATING` → `ACTIVE` → `CLEANUP_PENDING` → `COMPLETED`; más `FAILED` y `CANCELLED`.

Guardar en IndexedDB: Import ID, estado, generación de origen y de destino, progreso, último bloque procesado, errores, hashes y fecha de actualización.

Al abrir Monkey tras un cierre:

- En `ANALYZING`, `STAGING` o `VERIFYING`: ofrecer reanudar o cancelar; la colección anterior sigue activa.
- En `READY_TO_ACTIVATE`: la colección anterior sigue activa; ofrecer activar.
- En `ACTIVATING`: leer `activeGeneration`; si apunta a la nueva y está validada, mantenerla; si no, volver a la anterior.
- En `CLEANUP_PENDING`: reanudar la limpieza, que es idempotente.

La generación anterior solo se elimina cuando la nueva está validada, se ha leído, Monkey ha abierto correctamente con ella, no faltan medios y no quedan operaciones de recuperación. Ante errores de cuota: conservar la generación activa y detener la operación sin borrar nada.

### 5.8. Espacio y límites de extracción

Usar `navigator.storage.estimate()` como estimación, nunca como garantía. Exigir espacio libre estimado de: tamaño descomprimido previsto + max(20 %, 32 MiB), contando con que la colección anterior se mantiene. Sin espacio: detener sin modificar nada e informar. Capturar `QuotaExceededError` en todas las escrituras.

El tamaño de 105 MB es orientativo, no un máximo. Los límites de seguridad (tamaño descomprimido total, por archivo, número de entradas y ratio de compresión) son configurables, pero deben tener **valores numéricos concretos en producción**, documentados en el diseño técnico.

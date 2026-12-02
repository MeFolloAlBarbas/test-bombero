# Auditoría e integración de Monkey — 2 de diciembre de 2026

## 1. Alcance y fuentes

Se examinó el ZIP completo del repositorio Test Bombero Madrid facilitado en esta conversación y el prompt maestro actualizado el 1 de diciembre de 2026. La carpeta de trabajo parte de ese repositorio y contiene los cambios enumerados en este informe. La auditoría es estática y reproducible localmente; no equivale a una auditoría de producción ni a una prueba en dispositivos físicos.

## 2. Arquitectura original preservada

- Aplicación web estática publicada históricamente bajo `/test-bombero/`.
- `index.html` concentra la navegación, el renderizado y buena parte de la lógica original.
- Firebase Authentication y Firestore ya existentes se mantienen fuera del almacenamiento de cada respuesta de Monkey.
- `firebase-config.js`, `firestore.rules`, los datos JSON originales, `manifest.webmanifest`, los recursos visuales y las demás secciones se conservan.
- El módulo Monkey está separado bajo `monkey/` y se carga de forma dinámica desde la subvista de Laboratorio.

## 3. Punto de integración

La pestaña interna que antes mostraba «Glosario» se etiqueta ahora «Monkey» y monta `monkey/main.js` dentro del contenedor `monkey-root`. No se añade una pestaña principal nueva. Laboratorio, Fallos, Parecidos, Erratas y Normas permanecen. La vista `glosario-interno`, `glosario.json`, `glosarioHtml`, `glosarioBind` y el enlace desde términos emergentes permanecen para conservar la funcionalidad del glosario.

La función `window.MonkeyContext` pasa a Monkey el identificador de perfil lógico y el UID disponibles en la sesión existente. El almacenamiento local usa una base IndexedDB asociada al identificador de perfil resuelto; Monkey no introduce un segundo login.

## 4. Persistencia y modelo de datos

`monkey/storage.js` define IndexedDB con almacenes para mazos, notas, tarjetas, plantillas, etiquetas, medios, revisiones, estadísticas diarias, operaciones, importaciones, sesiones, tareas, tombstones, conflictos, configuración y generaciones. Se añade directorio OPFS por perfil para medios grandes cuando está disponible; los medios pequeños o navegadores sin OPFS usan IndexedDB.

Las respuestas de estudio se guardan en una única transacción IndexedDB. El módulo prepara `deviceId`, secuencia de operaciones, `operationId`, revisiones y tombstones para una futura V2. La sincronización no se encuentra activa.

## 5. Importador y protección de datos

El importador está compuesto por `zip-reader.js`, `sqlite-reader.js` y `anki-import.js`. Identifica estructuras antiguas y modernas, lee tablas SQLite, extrae campos/plantillas/tarjetas/etiquetas/mazos y procesa el manifiesto multimedia protobuf. Los formatos comprimidos con Zstandard dependen de la API del navegador; las pruebas Node usan el decodificador de `node:zlib`.

El análisis de ZIP, descompresión, lectura SQLite, extracción de medios y conversión se ejecuta en `anki-worker.js`, un Web Worker modular. La escritura de staging en IndexedDB/OPFS y la activación siguen coordinadas desde el hilo principal; el archivo completo se mantiene en memoria. La importación prepara una generación separada, verifica filas y referencias y cambia los metadatos de generación/colección activa en una transacción corta. Si falla antes de la activación, la generación anterior sigue activa y se intenta limpiar las filas de staging y los medios creados por la operación. No hay recuperación automática completa de la importación después de cerrar o recargar la pestaña.

## 6. Service Worker y funcionamiento offline

El repositorio original usa `firebase-messaging-sw.js` para Firebase Messaging. Se mantiene ese mismo archivo, mismo ámbito y eventos de notificación. Se añade caché de app shell para `index.html`, módulos Monkey, hojas de estilo, JSON y recursos esenciales. No se ha añadido un segundo worker. Los recursos configurados en `APP_FILES` se verifican en la suite contra el contenido del ZIP.

No se ha probado el ciclo completo `install`/`activate`/`fetch` en Chrome real ni la continuidad de notificaciones push en producción. La caché offline incorporada no demuestra por sí sola el funcionamiento offline de Firebase Authentication ni de funcionalidades que dependan de red.

## 7. Seguridad de contenido importado

El HTML de tarjeta pasa por sanitización y se muestra en un iframe con `sandbox="allow-scripts"` sin `allow-same-origin`. La CSP del documento bloquea conexiones, scripts externos, formularios, frames anidados, objetos y navegación. Los scripts de plantilla importados se eliminan del HTML principal y no tienen acceso al DOM de la aplicación.

Esta política limita intencionadamente la compatibilidad con plantillas Anki que requieren JavaScript o recursos externos. La matriz de compatibilidad se documenta como parcial/no compatible; no se relajan las protecciones para reproducirlas.

## 8. Resultado de pruebas locales

En Node.js 22.16.0:

- `npm run check`: correcto, incluidos los cuatro bloques JavaScript inline de `index.html`.
- `npm test`: 91 pruebas superadas y 0 fallidas.
- Simulaciones de planificador de 60 días con distintas cargas, límite global de capacidad y políticas de nuevas.
- Pruebas sintéticas de importación antigua/moderna, ZIP, CRC, SQLite, manifest protobuf, campos/plantillas, medios y copias.

No se ha conseguido ejecutar Chromium headless en este entorno; el proceso agotó el tiempo incluso con una página mínima. Por tanto, no hay una validación de interfaz o IndexedDB real. Las fixtures Anki son sintéticas y no equivalen a probar colecciones reales.

## 9. Accesos externos y publicación

Los archivos disponibles no proporcionan acceso a Firebase Console ni sus métricas de lecturas, escrituras, almacenamiento o transferencia. Tampoco hay evidencia de un remote GitHub conectado, de permisos de escritura ni de un despliegue ejecutado. No se han cambiado reglas Firebase, ni creado claves, ni subido código a producción.

## 10. Conclusión

La integración local y la sustitución visible de Glosario están implementadas en el árbol de trabajo. El núcleo de algoritmo, planificación, almacenamiento, importación, copia y UI básica existe y pasa las pruebas automatizadas indicadas. Sin embargo, los puntos recogidos en `STATUS.md` —en particular el decodificador Zstandard local, Web Workers, recuperación de importación, editor/buscador/estadísticas completas y pruebas reales— impiden declarar V1 aceptada. La sincronización y medición presupuestaria de Firestore corresponden a V2 y permanecen fuera de esta entrega.

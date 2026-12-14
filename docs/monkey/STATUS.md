# Estado verificado de Monkey — 7 de diciembre de 2026

## Revisión del 7 de diciembre (sustituye al dictamen del 2 de diciembre)

La auditoría inicial se hizo en solo lectura sobre el commit `55a8c6f`. Después se aplicó la **Fase 1 del plan** (ahorro de escrituras), sin tocar reglas, datos ni configuración de producción.

**CPEIS Toledo (primera fase, 7/12; ajustada el 8/12):** la web ya permite elegir oposición desde la cabecera. Toledo reutiliza el mismo motor de Monkey con una base local separada (`monkey_user_toledo_<pid>`), sin Firestore ni sync mientras no existan reglas específicas, y ofrece Monkey · Territorio; el apartado **Laboratorio se retiró de la interfaz el 8/12** (los datos y las rutas antiguas no se tocan). Territorio incluye un contrato de datos y un validador de paquetes; **no crea tarjetas** (esa parte corresponde a Claude) ni finge un mapa todavía. Detalle en `TOLEDO-Y-TERRITORIO.md`.

**Dictamen actual:** Monkey está integrado y en uso. El núcleo local (estudio, algoritmo, calendario, planificador, importación, edición, búsqueda, copias y sincronización) está implementado y cubierto por pruebas de Node. Lo que impide hablar de producto "cerrado" ya no es tanto el código como: (a) el **coste real de Firestore**, que no se puede certificar sin métricas de la consola; (b) las **pruebas en navegador y Android reales**, que no se pueden ejecutar en este entorno; y (c) la **documentación desactualizada** que aún describe 91 pruebas. La sincronización ya no usa «gana la última escritura»: aplica la Opción B (Fase 3).

**Verificado hoy:**

- `node scripts/check-inline.mjs`: 4 bloques JavaScript inline correctos.
- `node --test tests\*.test.js`: **218 pruebas, 0 fallos** (21 archivos).
- `monkey/sync.js` está conectado en `main.js` y arranca al montar Monkey si hay sesión.
- 126 commits desde el 2 de diciembre: estudio, editor, importación, copias, reparto de carga, búsqueda y sincronización han cambiado; `STATUS.md` y `AUDIT-REPORT.md` ya no reflejan el código.
- Cuotas gratuitas de Firestore comprobadas en la documentación oficial el 6/12/2026: 1 GiB almacenado, 50.000 lecturas/día, 20.000 escrituras/día, 20.000 borrados/día, 10 GiB/mes de salida.
- **Fase 1 aplicada:** guardado del perfil y ranking agrupados a 2 min, copia del PIN con mínimo de 10 min. Nueva prueba que fija esos umbrales.
- **Fase 3 aplicada:** bloqueo entre dispositivos con lease (5 min, sin bloquear si no hay red) y conflictos con la Opción B: se conservan las dos respuestas, se marca la tarjeta y se resuelve a mano. Detalle en `SINCRONIZACION-CONFLICTOS.md`.
- **Fase 4 aplicada en lo que se puede probar aquí:** el lector ZIP ya no carga el paquete entero en memoria; lee solo el final, el directorio central y cada entrada cuando se pide (prueba nueva de 300 KB que comprueba que ninguna lectura pide el archivo completo). Se mantienen el análisis en Web Worker, el progreso, la cancelación, el aviso de espacio y la recuperación de importaciones interrumpidas. Falta medirlo con un `.apkg` real de ~105 MB en Chrome Android.
- **CI añadida:** `.github/workflows/pruebas.yml` ejecuta las pruebas en cada push y *pull request*.
- **Rayitas de semanas ganadas corregidas (7/12):** la web ya no cambia de fuente cuando la lectura del documento único llega vacía un instante, la semana anterior no cuenta hasta que cierra el desempate del lunes a las 9:00 y sus netas quedan congeladas. Detalle en `RIESGOS-Y-DECISIONES.md` (apartado 8).
- **CPEIS Toledo aislado (7/12):** selector de oposición, rutas `#toledo/...`, Monkey compartido con base local `toledo_`, sync desactivado para Toledo y validador de paquetes de Territorio. Probado en navegador local con dos bases IndexedDB distintas y sin errores de consola. Detalle en `TOLEDO-Y-TERRITORIO.md`.
- **Ajustes del 8/12:** contador azul estable (baja de una en una al estudiar una nueva aunque pase a roja), apariencia por dispositivo (móvil = estilo Monkey; ordenador = estilo Anki para las manuales y CSS propio para las importadas), Laboratorio retirado de CPEIS Toledo, Fallos sin barra de desplazamiento y con dedo/flechas, y **Difícil cuenta como fallo** en el % de aciertos del informe.
- **Autocorrector ortográfico (8/12):** motor local Hunspell/Typo en `monkey/spell.js` (el texto no sale del dispositivo). El editor ofrece **Corregir ortografía** y `Ctrl+7`; **Revisar ortografía** en Buscar reúne las tarjetas con dudas, permite filtrar por mazo, navegar con flechas o deslizamiento, corregir una a una y **corregir en bloque** con resumen previo, una sola transacción y deshacer. Durante el estudio aparece un aviso discreto con el número de dudas y un panel de sugerencias, sin modificar la tarjeta hasta que el usuario elige. Guarda con el flujo atómico de notas y conserva el progreso de repaso.
- **Corrección del 9/12:** la cabecera vuelve a mostrarse limpia («Bombero Especialista Madrid» y «CPEIS Toledo») tras corregir la codificación de `index.html` y `firebase-messaging-sw.js`; el aviso de ortografía del estudio se calcula en `monkey/spell-worker.js` unos 700 ms después de pintar la tarjeta, para que responder o pasar de tarjeta no espere al diccionario ni a las sugerencias.

**Sin verificar (requiere consola o dispositivos):** consumo real de Firestore, reglas desplegadas en producción, paquetes Anki reales de varias generaciones, Chrome Android, notificaciones push y restauración real de una copia.

El detalle, las evidencias con rutas y líneas, el modelo de coste y las decisiones pendientes están en `RIESGOS-Y-DECISIONES.md`. El orden de trabajo está en `PLAN-DE-TRABAJO.md` y el análisis de passkeys en `PASSKEYS.md`.

---

# Histórico — Estado verificado el 2 de diciembre de 2026

## Dictamen

**Candidato integrado reforzado; V1 todavía no está certificada ni debe declararse terminada.** Monkey está integrado en el repositorio de Test Bombero Madrid, sustituyendo únicamente el acceso «Glosario» dentro de Laboratorio. La navegación principal, Laboratorio, Fallos, Parecidos, Erratas y Normas se conservan. Se mantienen `glosario.json`, las funciones del glosario y su acceso desde los términos emergentes de las preguntas.

La versión de trabajo incorpora biblioteca jerárquica, creación básica de mazos y tarjetas, importación de Anki con preparación por generaciones, estudio, algoritmo propio, planificador global, búsqueda, edición de campos de nota y plantillas, adjuntos multimedia manuales, estadísticas, suspensión/eliminación recuperable, almacenamiento local, copias `.monkey`, restauración, ZIP64 y precaché offline.

No se debe confundir **código integrado** con **funcionamiento validado en navegadores reales**. Tampoco se debe presentar la compatibilidad parcial de plantillas como compatibilidad completa con Anki.

## Validación reproducible ejecutada

Entorno: Node.js 22.16.0.

```bash
npm run check
npm test
```

Resultados de esta versión:

- `npm run check`: correcto. Comprueba los cuatro bloques JavaScript inline de `index.html`, los módulos `monkey/*.js`, el Service Worker y los archivos de pruebas.
- `npm test`: **91 pruebas superadas, 0 fallidas**.
- Incluye simulaciones deterministas de 60 días, algoritmo, calendario, planificador, límites de capacidad, importación sintética, reconciliación, recuperación segura de importaciones, edición de notas/plantillas, fusión de filas para copias, validación de medios, ZIP/ZIP64, SQLite, CRC, parser de búsqueda y Zstandard WASM.
- El decodificador WASM local se ejecutó en una prueba con una trama Zstandard real, sin `node:zlib`.
- Los recursos enumerados para precaché en el Service Worker se comprueban contra los archivos presentes en el paquete.

Estas pruebas se ejecutan con Node. No prueban el DOM real, IndexedDB/OPFS en Chrome, la experiencia Android ni la recepción real de notificaciones. Se intentó arrancar Chromium headless (incluida una página mínima y `--no-sandbox`), pero el proceso no devolvió el DOM antes de agotar el tiempo.

## Funcionalidad reforzada en este candidato

### Integración y estudio

- El botón «Monkey» ocupa el lugar interno que tenía «Glosario» en Laboratorio; no se ha creado una pestaña superior adicional.
- El glosario original permanece disponible.
- Biblioteca jerárquica, contadores de estado y entrada directa al estudio.
- Contadores de sesión por categoría, pregunta/respuesta aisladas, «Mostrar respuesta» y tres valoraciones: «Otra vez», «Difícil» y «Bien». No hay botón Fácil ni contador de posición.
- Intervalos iniciales de 15 minutos, 12 horas y 1 día.
- Creación manual básica de mazos y tarjetas; guardado de tarjeta, nota y operación en la misma transacción.

### Algoritmo, calendario y planificador

- Algoritmo propio con escalera inicial y graduación a 16 días.
- Reaprendizaje H/G implementado y probado para intervalos de 1 a 16.
- Cómputo de días efectivos en la zona horaria configurada, por defecto `Europe/Madrid`, incluidos cambios DST en las pruebas.
- Una única lista diaria global; abrir varios mazos no multiplica la capacidad.
- Capacidad adaptativa, límites globales y por mazo, rotación de nuevas, reserva mínima y adelanto limitado.
- Guardado de respuesta en una transacción que incorpora estado de tarjeta, revisión, estadísticas, operación y estado de tarea.

### Importación y recuperación

- Lector ZIP con ZIP64, límites de seguridad, comprobación CRC y rechazo de traversal, cifrado y variantes multidisco no admitidas.
- Se incorpora un decodificador Zstandard local compilado a WebAssembly. El importador del navegador carga el módulo desde el paquete local; no depende de CDN ni de `DecompressionStream('zstd')`.
- El decodificador WASM tiene una prueba independiente con trama Zstandard real. La importación moderna completa todavía no se ha probado en Chrome ni con exportaciones Anki reales.
- El análisis de paquetes sigue aislado en `anki-worker.js`.
- Las importaciones pasan por staging, verificación y activación mediante cambio transaccional del puntero de generación.
- La recuperación detecta estados interrumpidos: activa una generación que ya estaba completamente preparada y verificada o limpia un staging incompleto sin tocar la colección activa.
- Esta recuperación **no reanuda el análisis ni continúa la escritura desde el último bloque**. Una fase parcial se cancela y debe iniciarse de nuevo.
- Las reimportaciones preservan el progreso local; las tarjetas ausentes en el origen se mantienen como huérfanas recuperables.

### Editor, medios y copias

- El editor permite modificar los campos presentes de una nota, etiquetas y plantillas (pregunta, respuesta y CSS compartido), regenerando tarjetas afectadas sin reiniciar su progreso de aprendizaje.
- Se pueden adjuntar imágenes PNG/JPEG/GIF/WebP, audio MP3/OGG/WAV y vídeo MP4/WebM. El formato se valida por firma binaria y cada archivo tiene límite de 64 MiB. Los adjuntos se guardan en almacenamiento local y se insertan en el campo editado más recientemente.
- Los adjuntos de una edición cancelada se eliminan; los medios se incluyen en el guardado atómico de la nota y las tarjetas.
- La reconciliación entre generación activa y filas locales preserva campos y etiquetas de notas, plantillas/CSS, datos de mazo, progreso de tarjetas y contenido editado. Las pruebas verifican también la exportación lógica mediante `mergeActiveRows`.
- Las copias `.monkey` conservan hashes, conteos y relaciones; restauración como colección nueva o sustitución local.

### Búsqueda y estadísticas

- La búsqueda incluye AND implícito, OR, NOT, paréntesis, frases, campos, campos personalizados, comodines, etiquetas/mazos jerárquicos, estados, vencimientos, intervalos y validación de entradas.
- Se corrigió el parseo de comparadores de vencimiento, por ejemplo `due>=2026-12-02`.
- Las estadísticas incluyen contadores generales, distribución de estados/intervalos/dominio, actividad reciente y previsión de 16 días.

## Bloqueos y limitaciones que impiden cerrar V1

1. **Importación y rendimiento en navegador:** aunque el análisis ZIP/SQLite se ejecuta en un Web Worker, el fichero completo se carga en memoria y la escritura de staging/medios y la activación siguen coordinadas desde el hilo principal. No se ha medido bloqueo de interfaz ni uso de memoria con colecciones grandes en Chrome Android.
2. **Reanudación de importación:** existe recuperación segura al arrancar (activar generación verificada o limpiar staging incompleto), pero no reanudación exacta del análisis/escritura desde el último punto.
3. **Compatibilidad Anki parcial:** HTML, CSS, cloze, plantillas y medios tienen compatibilidad parcial. JavaScript de plantilla, recursos externos y ciertos filtros no se ejecutan. Los mazos filtrados no se reconstruyen como mazos filtrados normales; se informa de la limitación.
4. **Editor:** puede editar campos existentes, etiquetas, pregunta/respuesta de plantilla y CSS, y adjuntar medios. No implementa gestión completa de tipos de nota/campos (crear, renombrar, reordenar o borrar), editor cloze avanzado, edición multimedia completa ni historial de deshacer de cambios de contenido.
5. **Buscador:** la gramática principal está implementada y probada, pero no se ha certificado toda la gramática completa del maestro ni una capa de índices persistentes en IndexedDB, vista tabular completa, selección múltiple y operaciones masivas.
6. **Estadísticas:** hay contadores, historial reciente, distribución y previsión; siguen faltando vistas históricas y análisis completos de déficit, carga y recuperación solicitados en el maestro.
7. **Combinación de copias:** restaurar como nueva colección y sustituir sí están implementados. La combinación de dos copias modificadas con resolución explícita de conflictos no está implementada; no se ha fingido una combinación automática.
8. **ZIP64 y colecciones extremas:** el lector y el generador admiten ZIP64 y las pruebas fuerzan cabeceras ZIP64 pequeñas. Se mantienen límites defensivos (2 GiB total y 512 MiB por entrada); no se ha probado un paquete real extremo ni un archivo de varios GiB.
9. **Pruebas reales:** no se han probado paquetes reales de Anki de varias versiones, Chrome de escritorio, Chrome Android, proveedores de archivos del sistema ni regresión interactiva de todas las secciones de Test Bombero Madrid. Chromium headless no pudo arrancar de forma utilizable en este entorno.
10. **Publicación V1:** no se ha realizado commit ni despliegue. No se ha confirmado acceso al repositorio remoto ni se ha podido verificar producción bajo `/test-bombero/`.
11. **Firestore/V2:** la sincronización automática no está implementada. No hay métricas reales de Firebase/Firestore disponibles para certificar el coste incremental o aprobar el presupuesto de V2.

## Condición de aceptación

V1 solo debe declararse terminada después de resolver los puntos 1–9 y ejecutar la matriz completa de `10-testing-and-acceptance.md` en navegador real, Android y con colecciones Anki reales. La publicación y la regresión del sitio completo siguen pendientes. V2 queda fuera de esta entrega y exige además acceso verificable a métricas/configuración del proyecto Firebase antes de aprobar el presupuesto.

## Archivos

- `MASTER.md`: prompt maestro original completo.
- `00`–`10`: especificación técnica modular y aceptación.
- `AUDIT-REPORT.md`: auditoría e historial de cambios reales.
- `monkey/`: módulos de la aplicación.
- `tests/`: pruebas automatizadas y harness manual de navegador.

## Revisión en Chrome real — 2 de diciembre de 2026 (Claude)

Se probó en Chrome (Playwright) dentro de la web y con dos mazos reales del usuario (ACS α, 354 tarjetas; Infraestructuras Eléctricas α, 544; formato moderno con imágenes). Fallos encontrados y corregidos:

- Importación colgada al 12 %: `DecompressionStream` se bloqueaba por contrapresión (`zip-reader.js`).
- Estudio: `txDone` no estaba definido en `main.js`.
- Tarjeta en blanco: volver a asignar `srcdoc` a un iframe ya cargado lo deja sin pintar en Chrome; ahora se crea un iframe nuevo.
- Formato moderno de Anki: tablas `WITHOUT ROWID` (páginas de índice) y comentarios dentro de `CREATE TABLE` no se leían; columna `id integer NOT NULL PRIMARY KEY`. Comprobado tabla a tabla contra SQLite.
- Dos `.apkg` del mismo perfil de Anki compartían identidad y el segundo ocultaba al primero.
- Imágenes rotas: el iframe aislado no puede abrir `blob:`; se usan `data:`.
- Buscador sin resultados al escribir.
- Service Worker: ya no sirve `preguntas.json`/`plan.json` desde caché (red primero), no precarga `decoder.wasm` (2,5 MB) y se instala aunque falte algún archivo (los avisos no dependen de la caché).
- Almacenamiento: cada reimportación dejaba la generación anterior entera; ahora se borra. Se pide almacenamiento persistente tras importar.
- Algoritmo v2: un fallo en un escalón de 2 días o más pasa a reaprendizaje (como en repaso) y acertar con retraso cuenta los días reales. La escalera y el tope de 16 días no cambian.
- Interfaz: al mostrar la respuesta se ve el reverso (como Anki); opción «Fondo de las tarjetas: siempre oscuro»; iconos de sincronización, lápiz y papelera; colores de la web.

- **Ranking móvil (14/12):** la fila propia se pinta al instante con el estado local (semana en curso) aunque el envío tarde; si el servidor trae más respuestas del mismo perfil, manda el servidor. El envío ya no se marca como hecho si falla: `rkSet` propaga errores, `RANK.set` espera las dos escrituras y `pushRankNow` reintenta con espera (sin solapar envíos). Al abrir Ranking se fuerza el envío.

<!-- Extracted verbatim from the master specification, lines 931-1168. -->

## 18. Pruebas obligatorias

Unitarias, de integración y de carga. Que la interfaz funcione no basta.

| Área | Casos mínimos |
| --- | --- |
| Algoritmo | Todos los pasos; Otra vez, Difícil y Bien en cada fase; intervalos iniciales exactos 15 min / 12 h / 1 d; transición atómica de `new` a `learning`; Otra vez reinicia; Difícil avanza desde el índice 0 y repite el paso actual desde índices posteriores; Bien salta al índice 2 desde el índice 0 y después avanza; graduación a 16; reaprendizaje; H y G de 1 a 16; redondeo; máximos; cambio de escalera con tarjetas en aprendizaje; persistencia tras reabrir; versión por tarjeta y aplicación de la nueva solo tras responder; migraciones explícitas |
| Calendario | Sábados y domingos completos, reducidos y de descanso; descansos consecutivos; vencimiento a las 00:00; tiempo real frente a días efectivos; pasos cortos que vencen en descanso; fecha teórica, planificada y retraso; cambios de calendario; zona de la cuenta; dispositivos en otra zona; horario de verano e invierno cerca de medianoche |
| Planificador | Todas las simulaciones de 10.11; ninguna tarjeta perdida ni duplicada; capacidad nunca superada; ningún atraso pospuesto indefinidamente; adelanto no estudiado; estabilidad de la lista del día |
| Guardado atómico | Éxito; fallo en estado, estadísticas, historial o registro de operaciones; cierre durante la transacción y justo después del commit; doble clic; `operationId` repetido; dos pestañas respondiendo la misma tarjeta. Nunca un estado parcial |
| Importación | Colecciones pequeñas, grandes y cercanas a 105 MB; formato moderno y heredado; `.apkg`, `.colpkg` y `collection.apkg`; imagen, audio, vídeo; cloze, inversas, plantillas, CSS, `{{type:}}`; etiquetas anidadas; archivos dañados; ZIP anómalos y Zip Slip; nombres duplicados; medios rotos; cancelación; falta de espacio; cierre en cada estado de 5.7.1; fallo al activar. La colección anterior nunca se daña |
| Identidad | Reimportar igual y con cambios de contenido, campos, plantillas e IDs; tarjetas nuevas en notas existentes; desaparecidas; duplicados; GUID repetidos o ambiguos; notas sin tarjetas; tarjetas huérfanas |
| Migraciones | Pequeña y masiva; cierre, reanudación, validación fallida, activación, vuelta atrás y limpieza; falta de espacio; pestaña secundaria. Nunca se activa una generación incompleta |
| Almacenamiento compartido | Una y varias cuentas con colecciones grandes; otras secciones y cachés ocupando cuota; importar y migrar con poco espacio; errores de cuota. No se atribuye a Monkey el espacio ajeno ni se borran datos de otras cuentas |
| Aislamiento | Dos cuentas en el mismo navegador: bases, medios, estadísticas y mazos separados; cambio de cuenta limpia la memoria; cerrar sesión conserva los datos |
| Concurrencia | Dos pestañas; misma tarjeta; importar mientras otra consulta; cierre durante sincronización; leases caducados; migración con varias pestañas |
| Service Worker y CSP | Precaché; apertura offline; navegación; actualización de cachés y borrado solo de las propias; actualización durante estudio; rutas bajo `/test-bombero/`; sin interferencias con el resto de la web; contenido dentro del iframe; acceso al contexto principal bloqueado; CSP meta aplicada |
| Iframe y teclado | Atajos con el foco dentro y fuera del iframe; mensajes falsificados por la plantilla rechazados; `{{type:}}` sin disparar atajos |
| Buscador | Todos los casos de 14.8 |
| Copias | Exportar, restaurar como nueva y combinar; archivo corrupto; versión antigua con y sin migrador; medios ausentes; transferencia entre dos dispositivos en V1 |
| Sincronización (V2) | Uno y dos dispositivos online y offline; respuestas simultáneas; conflictos de aprendizaje, contenido y plantilla; paquetes repetidos, incompletos y fuera de orden; huecos y avance del cursor; `create` con resultado ambiguo; desconexión durante el envío; operaciones que nunca llegaron; fragmentos corruptos y manifiestos incompletos; fallo al activar; lease perdido y fencing; compactación con dispositivo inactivo; reactivación tras más de 40 días con trabajo offline; tombstone frente a modificación antigua; colección incompatible. Nunca se pierde una operación local |
| Rendimiento y cuotas | 1, 10 y 40 usuarios con 1.000 respuestas diarias y 1, 2 y 5 dispositivos: lecturas, escrituras, eliminaciones, almacenamiento, transferencia, memoria y tiempo de respuesta. Medición real, no solo cálculo |

## 19. Fases de desarrollo

### 19.0. Forma de trabajo

Este documento es el maestro de requisitos. Antes de programar, dividirlo en el repositorio sin perder contenido:

```
/docs/monkey/
    00-overview-and-decisions.md
    01-audit-and-integration.md
    02-data-model-and-storage.md
    03-anki-import.md
    04-algorithm-and-calendar.md
    05-planner-and-statistics.md
    06-search-study-editor.md
    07-backup-and-restore.md
    08-security-and-service-worker.md
    09-sync-v2.md
    10-testing-and-acceptance.md
/prompts/
    phase-01-audit.md … phase-NN-*.md
```

Cada prompt de fase contiene solo: objetivo, documentos y apartados de referencia, restricciones que no puede vulnerar, archivos a crear o modificar, criterios de aceptación, pruebas a ejecutar y condiciones para detenerse y comunicar un bloqueo. Ante cualquier decisión no cubierta por la especificación: detenerse y preguntar, no improvisar.

### 19.1. V1 — Monkey local

| Fase | Contenido | Puerta para avanzar |
| --- | --- | --- |
| 1. Auditoría | Apartado 4 | Diagnóstico entregado y aprobado, con presupuesto de Firestore medido |
| 2. Diseño técnico | Esquema de IndexedDB y OPFS; modelo de datos, identidades y registro de operaciones; máquinas de estados de importación y migración; pseudocódigo y simulaciones del planificador; matriz de compatibilidad de Anki; matriz de seguridad; gramática del buscador; estrategia de Service Worker y CSP; límites numéricos de extracción | **Conformidad expresa de la usuaria.** Sin contradicciones con este documento |
| 3. Núcleo local | Almacenamiento, aislamiento, versionado, migraciones, guardado atómico, algoritmo, calendario | Pruebas de algoritmo, calendario, guardado atómico, migraciones, aislamiento y concurrencia superadas |
| 4. Importación | Apartado 5 | Pruebas de importación e identidad superadas con colecciones reales |
| 5. Planificador y estadísticas | Apartados 10 y 11 | Simulaciones de 10.11 reproducidas por el código y pruebas del planificador superadas |
| 6. Buscador, estudio y edición | Apartados 14 y 15 | Pruebas de buscador, iframe y teclado superadas |
| 7. Service Worker y seguridad | Apartados 7 y 17 | Pruebas offline, de Service Worker y CSP superadas sin regresiones en la web |
| 8. Copias | Apartado 13 | Pruebas de copias superadas |
| 9. Integración y publicación V1 | Navegación y diseño; verificación en producción bajo `/test-bombero/` | Criterios V1 de 20 cumplidos; ninguna regresión en Test Bombero Madrid |

### 19.2. V2 — Sincronización automática

| Fase | Contenido | Puerta para avanzar |
| --- | --- | --- |
| 10. Diseño de sincronización | Documentos de ejemplo de cada colección de Firestore; máquinas de estados de paquete, dispositivo e instantánea; reglas de seguridad; presupuesto de 3.3 calculado | Conformidad expresa de la usuaria |
| 11. Implementación | Apartado 12 | Pruebas de sincronización entre dos dispositivos, offline, conflictos y reactivación superadas |
| 12. Carga y publicación V2 | Pruebas de cuotas con proyecto de pruebas | Consumo medido dentro del presupuesto; criterios V2 cumplidos |

No empezar una fase sin superar la puerta de la anterior. Que el código compile nunca basta: cada fase demuestra que conserva los datos y funcionalidades anteriores.

## 20. Criterios de finalización

### V1

1. Integrado en Test Bombero Madrid con su diseño; la navegación existente sigue funcionando.
2. Reutiliza la autenticación existente.
3. Datos aislados por cuenta; cerrar sesión no los borra.
4. Importa `.apkg` y `.colpkg` en formato moderno y heredado, conservando contenido y estructura, con informe de compatibilidad.
5. Las reimportaciones mantienen identidad y progreso.
6. Las colecciones grandes se importan sin bloquear la interfaz; una importación fallida no daña la anterior.
7. Migraciones recuperables y verificables.
8. Cada respuesta se guarda atómicamente con estado, acumuladores, historial y operación; los duplicados se detectan por `operationId`.
9. El algoritmo cumple exactamente el apartado 8; en el primer paso los botones muestran y programan 15 min / 12 h / 1 d; cada tarjeta conserva su versión de algoritmo y calendario.
10. Calendario de días efectivos, vencimientos a las 00:00, zona de la cuenta, intervalos desde la respuesta real.
11. El planificador implementa el apartado 10 y supera sus simulaciones; la capacidad adaptativa puede subir y bajar.
12. Tarjetas nuevas dentro de sus límites y reparto.
13. Índice de dominio y estadísticas correctos, con acumuladores permanentes.
14. Buscador con la sintaxis definida y errores claros.
15. Edición durante el repaso; atajos dentro y fuera del iframe.
16. Suspensión, eliminación con tombstone y purga explícita.
17. Funciona sin conexión; el Service Worker no interfiere con el resto de la web.
18. Contenido importado aislado con sandbox y CSP compatible con GitHub Pages.
19. Copias `.monkey` exportables y restaurables; almacenamiento compartido gestionado.
20. El modelo de datos incluye registro de operaciones, revisiones, tombstones y `collectionId`.

### V2

21. Las operaciones se publican, reciben y aplican sin pérdidas ni duplicados.
22. Los cursores nunca avanzan sobre huecos; los cortes solo incluyen secuencias contiguas incorporadas.
23. Conflictos de aprendizaje y contenido detectados y resueltos sin pérdida.
24. El progreso nunca se aplica sobre una colección incompatible.
25. Instantáneas fragmentadas, verificadas y activadas dentro de los límites de Firestore.
26. La compactación solo elimina lo incluido en una instantánea activa y válida.
27. Dispositivos inactivos gestionados y reactivados sin perder trabajo offline.
28. Sin Blaze, Storage ni Cloud Functions; consumo medido dentro del presupuesto en los escenarios de 1, 10 y 40 usuarios.

**Prioridad absoluta:** integridad de los datos, funcionamiento local, seguridad del contenido importado y compatibilidad con la web existente. No simplificar ni eliminar requisitos por comodidad. Si algo no cabe en las restricciones técnicas o económicas, explicarlo antes de sustituirlo por una alternativa.

## Anexo de cambios posteriores — 1 de diciembre de 2026

Este anexo amplía y, cuando se indique expresamente, modifica el documento maestro anterior. No elimina ni resume sus requisitos. Debe leerse junto con los 19 apartados originales.

### A.1. Precedencia y conservación del documento

1. El documento maestro original sigue vigente íntegramente, salvo las modificaciones explícitas de este anexo.
2. Este anexo recoge decisiones y cambios expresados después de generar el documento maestro.
3. Si una regla del anexo modifica una regla anterior, prevalece la del anexo.
4. Si existe una contradicción no resuelta, detener la implementación y documentarla. No elegir una solución por intuición.
5. No reducir requisitos para presentar una versión parcial como si fuese el producto completo.

### A.2. Integración en la navegación: sustituir Glosario

La sección Monkey debe ocupar el espacio de navegación que actualmente corresponde a **Glosario** en Test Bombero Madrid.

- Sustituir el acceso de navegación «Glosario» por «Monkey».
- El destino debe abrir el módulo Monkey integrado dentro de Test Bombero Madrid.
- No añadir Monkey como una sección adicional que duplique el espacio de navegación ocupado por Glosario.
- No eliminar ni modificar el contenido, los datos o los archivos de Glosario sin necesidad. El cambio solicitado es sustituir su acceso visible en la navegación por el acceso a Monkey; conservar el código y los datos de Glosario salvo que la auditoría demuestre que hay que retirarlos.
- Mantener intactos el resto de apartados, navegación, estilos, autenticación, permisos, Firebase, rutas, Service Worker y funcionalidades de Test Bombero Madrid.
- Reutilizar la sesión de Firebase Authentication existente. No crear un segundo sistema de autenticación.
- Antes de modificar el sitio, obtener y auditar el repositorio completo y ejecutar la versión existente. No reconstruir `index.html` a partir de la web pública ni reemplazarlo por el `index.html` del módulo independiente.
- Integrar Monkey en la arquitectura real del sitio, respetando la ruta base `/test-bombero/` y todos los recursos relativos.
- La integración no se considera terminada hasta comprobar en producción que el acceso «Monkey» sustituye a «Glosario», que las demás secciones siguen funcionando y que no hay regresiones.

### A.3. Acción principal de la biblioteca: «Importar Mazo»

En la biblioteca de Monkey, la acción que anteriormente podía aparecer como «Añadir tarjeta» debe pasar a ser **«Importar Mazo»**.

Este cambio es funcional, no meramente textual:

- La acción abre el flujo de importación de colecciones/mazos de Anki.
- No debe abrir el editor de una tarjeta individual ni crear una tarjeta vacía.
- La creación o edición individual de tarjetas seguirá disponible desde el editor correspondiente, como acción secundaria donde proceda.
- El botón debe estar integrado en el diseño de la biblioteca y no desplazar ni sustituir la lista jerárquica de mazos.

### A.4. Importación de Anki mediante arrastrar y soltar

La biblioteca debe permitir importar un archivo de Anki simplemente arrastrándolo y soltándolo sobre una zona de importación claramente identificable.

Requisitos de interacción:

1. Arrastrar un archivo compatible sobre la zona debe activar un estado visual de destino.
2. Al soltarlo, iniciar directamente el análisis y el flujo de importación, sin obligar al usuario a buscar un segundo botón de confirmación para seleccionar el archivo.
3. También debe existir un selector de archivos para dispositivos táctiles y usuarios que no puedan arrastrar y soltar.
4. En Android, el selector debe permitir elegir el archivo desde Descargas o desde el proveedor de archivos del sistema.
5. Mostrar progreso real de análisis, extracción, validación, conversión e importación.
6. Permitir cancelar antes de la activación final, limpiando únicamente los datos temporales de esa importación.
7. Si el archivo no es compatible, está dañado o tiene contenido que no se puede importar, explicar qué ocurre y qué elementos se conservarán o se omitirán.
8. No mostrar éxito hasta que la transacción de importación y la activación de la colección hayan terminado correctamente.

Formatos:

- `.apkg`, incluidos los formatos modernos y heredados contemplados en el apartado 5.
- `.colpkg`, con el tratamiento definido en el documento maestro.
- `collection.apkg` cuando corresponda.
- Los formatos comprimidos o variantes que no se puedan procesar deben detectarse y comunicarse expresamente; nunca fingir que se han importado.

La importación debe cumplir el apartado 5 completo del documento maestro: notas, tarjetas, campos, plantillas, tipos de nota, CSS, etiquetas, jerarquía de mazos, identificadores, GUID, programación, historial y multimedia según la matriz de compatibilidad. Debe conservar la estructura y el contenido de origen en la medida definida por esa matriz.

La importación no puede limitarse a extraer el texto frontal y posterior de las tarjetas. Debe implementar la compatibilidad completa exigida en el apartado 5, incluyendo los formatos modernos, el contenido multimedia y la identidad de notas y tarjetas.

### A.5. Integridad, duplicados y reimportación

- La importación se realiza mediante staging y activación atómica conforme al apartado 5.7.
- Un error, cierre del navegador, falta de espacio o cancelación nunca debe dejar una colección parcialmente activa ni dañar los mazos que ya existían.
- Reimportar el mismo archivo no debe duplicar notas, tarjetas, medios ni historial.
- Si el contenido de una colección ya importada ha cambiado, aplicar las reglas de identidad, reconciliación y actualización del apartado 5; no tratarla automáticamente como una colección completamente nueva.
- La fusión de colecciones debe ser explícita cuando así lo exige el documento maestro.
- Los conflictos y elementos no compatibles deben aparecer en un informe antes de activar la importación.
- No reiniciar el progreso de aprendizaje ni sobrescribir datos locales por una decisión implícita.
- Mantener las copias de seguridad y los mecanismos de recuperación definidos en los apartados 6, 7 y 13.

### A.6. Presentación visual y comportamiento de las tarjetas

Se consolidan las decisiones de interfaz ya recogidas en los apartados 2.1.1, 2.1.2 y 15.1:

- En la tarjeta de estudio no debe aparecer el rótulo «Respuesta».
- No debe aparecer la pregunta auxiliar «¿Cómo de bien la recordabas?» ni otra equivalente.
- No debe aparecer un bloque «Última acción».
- No debe aparecer numeración de posición, por ejemplo «1/124» o «Tarjeta 18 de la sesión».
- Antes de revelar solo aparece «Mostrar respuesta».
- Después de revelar aparecen exactamente tres valoraciones: «Otra vez», «Difícil» y «Bien». No añadir «Fácil».
- El intervalo calculado debe mostrarse dentro de cada botón, encima del nombre de la valoración.
- Los botones son compactos, rectangulares, de altura y relleno reducidos, con esquinas discretamente redondeadas. No deben ser cuadrados, elípticos ni cápsulas.
- Las letras y cifras deben ser pequeñas, finas o de peso regular/medio, con poca separación vertical entre intervalo y etiqueta.
- Mantener el equilibrio de anchura entre los tres botones y su legibilidad en móvil.
- Los intervalos se calculan desde el estado real de la tarjeta y el algoritmo; no son textos decorativos ni valores fijos fuera de las reglas.
- Para el primer paso de aprendizaje, los intervalos son exactamente: Otra vez = 15 min; Difícil = 12 h; Bien = 1 d. Se mantiene la escalera definida en el apartado 8 y no se recupera el intervalo alternativo de 22 min 30 s.

### A.7. Contadores de pendientes de la sesión

Se mantiene la distinción estricta del apartado 2.1.1 entre:

- Contadores de estado algorítmico de la biblioteca.
- Indicadores de tarjetas que todavía quedan pendientes en la sesión diaria.

Los tres indicadores de sesión (azul, rojo y verde) deben disminuir después de cada respuesta solo cuando el guardado atómico se haya confirmado. La tarea respondida se retira de la lista pendiente, aunque la tarjeta permanezca en la misma fase. Los pasos cortos que vuelvan a vencer ese mismo día pueden incorporarse de nuevo cuando llegue su vencimiento. No hay decrementos dobles, cifras negativas ni duplicación de tareas.

### A.8. Entrega: aplicación completa, no prototipo presentado como producto final

El objetivo del proyecto es el Monkey completo descrito en este documento, no una maqueta ni un primer esquema.

- No declarar terminado el proyecto por disponer de una biblioteca básica, un algoritmo parcial o una pantalla de estudio de demostración.
- No presentar tarjetas de ejemplo como si fueran tarjetas reales del usuario. Los datos de demostración deben estar claramente identificados y poder eliminarse sin afectar a los datos reales.
- No sustituir módulos pendientes por botones sin función, pantallas vacías, cifras fijas o simulaciones.
- Cada requisito debe clasificarse como implementado, probado, pendiente o bloqueado. «Implementado» no equivale a «probado».
- La aplicación solo puede considerarse V1 completa cuando se hayan completado todas las fases V1 del apartado 19.1 y se hayan superado las pruebas y criterios de aceptación correspondientes del apartado 18 y del apartado 20.
- La sincronización automática entre dispositivos pertenece a V2 y no debe anunciarse como disponible en V1.
- Las funciones de importación, planificación, búsqueda, edición, copias, aislamiento, seguridad y funcionamiento offline que el documento asigna a V1 sí forman parte del producto completo V1; no se pueden dejar como mejoras opcionales.
- Si una entrega intermedia se proporciona para pruebas, rotularla de forma visible como **prototipo parcial** y enumerar con precisión qué está implementado, qué está probado y qué falta.
- No afirmar que se ha modificado el repositorio, integrado la navegación o publicado el sitio si no se ha accedido al repositorio y verificado el cambio real.

### A.9. Criterio de aceptación de la experiencia móvil

La versión móvil debe permitir completar los flujos principales desde Android:

- Abrir Monkey desde la navegación de Test Bombero Madrid.
- Importar un archivo de Anki mediante el selector del sistema, sin requerir arrastrar y soltar.
- Ver el progreso y el resultado de la importación.
- Estudiar tarjetas, revelar respuestas y registrar las tres valoraciones.
- Consultar la biblioteca y sus contadores.
- Buscar, editar y gestionar mazos y tarjetas según las funciones V1.
- Exportar y restaurar copias de seguridad.
- Continuar estudiando sin conexión una vez cargada la aplicación y sus recursos necesarios.

No exigir al usuario instalar Termux, ejecutar comandos ni iniciar manualmente un servidor local para utilizar la versión publicada de Monkey. Termux solo fue un método temporal de prueba del prototipo local; no forma parte del producto final ni del procedimiento normal de uso.

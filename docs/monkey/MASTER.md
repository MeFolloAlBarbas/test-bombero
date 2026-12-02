# Monkey — Prompt maestro completo (actualizado 1-12-2026)

Dec 1, 2026 · @beatriz

## 0. Decisiones de cierre

Esta versión integra las tres revisiones y no deja decisiones de arquitectura al desarrollador. Las marcadas con **\[D\]** son valores por defecto elegidos en la revisión: pueden cambiarse aquí antes de entregar el documento, nunca durante la implementación.

| Decisión | Valor | Apartado |
| --- | --- | --- |
| Alcance | V1: Monkey local completo, con transferencia manual. V2: sincronización automática | 19 |
| Unidad de capacidad **\[D\]** | Respuestas (cada pulsación de Otra vez, Difícil o Bien) | 10.0 |
| Tarjetas nuevas con atraso **\[D\]** | No se bloquean por regla: solo reciben la capacidad sobrante tras vencidas y atrasadas. Mínimo diario configurable, por defecto 0 | 10.6, 10.8 |
| Pasos de aprendizaje de 24 h o más | Se planifican y ordenan como revisiones; pueden adelantarse | 10.4, 10.7 |
| Índice de dominio **\[D\]** | Fórmula R/H con factor de confianza | 11.1 |
| Búsqueda por campo **\[D\]** | Parcial por defecto; `campo:=valor` para coincidencia exacta | 14.5 |
| Dispositivos por cuenta **\[D\]** | 5 para dimensionar cuotas; configurable | 16.5 |
| Importación de `.colpkg` | Como colección nueva por defecto; fusión siempre explícita | 5.1.1 |
| Modelo de datos en V1 | Preparado para sincronizar: `operationId`, secuencia por dispositivo, revisiones, tombstones y `collectionId` desde el primer día | 6.1 |
| Forma de uso del documento | Documento maestro de requisitos + módulos en `/docs/monkey/` + prompt corto por fase | 19.0 |

**Cambios respecto a la versión casi definitiva:** sincronización simplificada (sin destinatarios ni confirmaciones por receptor), capacidad adaptativa sin efecto trinquete, clasificación de aprendizaje por duración del paso, formatos modernos de Anki y `.colpkg`, puente de teclado del iframe, acumuladores estadísticos, máquinas de estados de importación, reglas de suspensión, eliminación y tarjetas derivadas, presupuesto de Firestore descontando el consumo existente y puertas de aprobación entre fases.

**Regla de precedencia:** si dos apartados parecen contradecirse, prevalece el más específico. Si la contradicción persiste, detenerse y preguntar.

## 1. Objetivo general

Desarrollar **Monkey**, un sistema de repetición espaciada inspirado en Anki, integrado como sección de la web existente **Test Bombero Madrid**. Debe importar colecciones de Anki, estudiar con un algoritmo propio, planificar sesiones, mostrar estadísticas, buscar y editar tarjetas, funcionar sin conexión y, en V2, sincronizar entre dispositivos.

No es una aplicación independiente ni una reconstrucción de la web: respeta su diseño, arquitectura, autenticación y funcionalidades.

Prioridades, por orden:

1. Funcionamiento local y sin conexión.
2. Conservación íntegra de los datos importados.
3. Aislamiento de datos entre usuarios.
4. Sincronización fiable entre dispositivos (V2).
5. Consumo mínimo de Firebase.
6. Rendimiento con colecciones grandes.
7. Interfaz coherente con Test Bombero Madrid.
8. Actualizaciones y migraciones sin pérdida de información.

No sacrificar la integridad de los datos para simplificar la implementación.

## 2. Integración en Test Bombero Madrid

Web de destino: https://mefolloalbarbas.github.io/test-bombero/ — GitHub Pages, ruta base `/test-bombero/`.

### 2.1. Integración visual

Añadir Monkey como nueva sección, manteniendo las existentes (Hoy, Laboratorio, Ranking, Panel, Inicio). Reutilizar colores, tipografías, espaciados, botones, bordes, iconografía, componentes, navegación y adaptación móvil. No crear una interfaz que parezca de otra aplicación.

Antes de desarrollar, inspeccionar el repositorio completo y ejecutar la web en local. No deducir la implementación a partir de la vista pública.

#### 2.1.1. Pantalla principal y biblioteca de mazos

La pantalla principal de Monkey será una **biblioteca jerárquica de mazos**, no un dashboard de actividad ni una pantalla de resumen.

- No mostrar paneles o indicadores de «distribución de hoy», nuevas disponibles, pendientes de hoy, repasadas hoy, racha actual, tiempo estimado, porcentaje de progreso diario ni estadísticas generales en la pantalla principal.
- No añadir tarjetas-resumen, gráficos, bloques de métricas ni pestañas de navegación para separar biblioteca, estudio, planificación y estadísticas. La interacción principal debe ser directa y visual, sin pasos intermedios innecesarios.
- Cada fila de mazo muestra el nombre y, alineados a la derecha, tres contadores numéricos: tarjetas nuevas/no vistas en azul; tarjetas en aprendizaje en rojo; tarjetas aprendidas en verde. Los contadores deben proceder del estado real de las tarjetas y actualizarse tras cada respuesta o cambio de estado.
- Los números son suficientes para comunicar el estado. **No mostrar leyendas, textos auxiliares ni explicaciones que describan qué significa cada color o contador.** Tampoco añadir etiquetas textuales como «Nuevas», «Aprendiendo» o «Aprendidas» junto a las cifras.
- Los contadores en cero pueden atenuarse visualmente, sin ocultar la posición ni alterar el orden de las tres cifras.
- Los contadores representan el estado algorítmico actual de las tarjetas, no valores de ejemplo ni estadísticas históricas. La clasificación es: azul = `phase: new`; rojo = `phase: learning` o `phase: relearning`; verde = `phase: review`. Una tarjeta se cuenta una sola vez y únicamente en una de esas tres categorías. Las tarjetas suspendidas, huérfanas o en conflicto quedan excluidas de los tres contadores mientras mantengan esa condición, porque no participan en el estudio normal ni en el planificador. Al reactivarlas o resolver el conflicto, vuelven a contarse según su fase real, sin reiniciar su progreso.
- El recuento de cada mazo incluye sus tarjetas y las de todos sus submazos descendientes. El recuento de un submazo incluye su propio contenido y el de sus descendientes, pero no el de sus mazos ascendientes ni el de sus hermanos. No sumar dos veces una tarjeta por pertenecer a varias vistas jerárquicas.
- Los contadores se obtienen del estado persistido de las tarjetas (fuente de verdad). No se implementan como cifras fijas ni como acumuladores independientes que puedan desviarse del estado real. Se pueden mantener índices o agregados derivados por rendimiento, pero deben poder reconstruirse y verificarse desde las tarjetas. Tras cada operación que cambie el estado o la elegibilidad de una tarjeta, actualizar de forma coherente todos los contadores afectados del mazo y de sus ascendientes.
- **Transiciones de los contadores de estado de la biblioteca**, que deben reflejarse tras el guardado confirmado:

| Estado anterior | Respuesta | Estado posterior | Cambio visible |
| --- | --- | --- | --- |
| Nueva (`new`) | Otra vez, Difícil o Bien | Aprendizaje (`learning`) | Azul −1; rojo +1 |
| Aprendizaje (`learning`) | Otra vez o Difícil | Aprendizaje (`learning`) | Sin cambio de contador |
| Aprendizaje (`learning`) | Bien, pero aún quedan pasos | Aprendizaje (`learning`) | Sin cambio de contador |
| Aprendizaje (`learning`) | Bien, completa el último paso y se gradúa | Revisión (`review`) | Rojo −1; verde +1 |
| Reaprendizaje (`relearning`) | Otra vez | Reaprendizaje (`relearning`) | Sin cambio de contador |
| Reaprendizaje (`relearning`) | Difícil o Bien y vuelve a revisión | Revisión (`review`) | Rojo −1; verde +1 |
| Revisión (`review`) | Otra vez | Reaprendizaje (`relearning`) | Verde −1; rojo +1 |
| Revisión (`review`) | Difícil o Bien | Revisión (`review`) | Sin cambio de contador |

- La pulsación por sí sola no modifica los contadores. Primero debe completarse el commit atómico de la respuesta en IndexedDB; solo después se refleja el nuevo estado en pantalla. Si el guardado falla, los contadores permanecen exactamente como estaban y la tarjeta no se retira de la sesión. Evitar dobles decrementos por doble clic, reintentos o eventos repetidos mediante `operationId`.
- **Los contadores de la biblioteca y los indicadores de pendientes de la sesión son conceptos distintos.** Los primeros muestran el total de tarjetas por fase algorítmica y siguen la tabla anterior. Los indicadores de la sesión muestran cuántas tarjetas quedan pendientes en la lista comprometida del día para el mazo seleccionado; no son una copia de los totales de la biblioteca.
- En la sesión se mantienen los tres indicadores azul, rojo y verde, agrupando las tarjetas pendientes según su fase actual: nuevas (`new`), aprendizaje/reaprendizaje (`learning`/`relearning`) y revisión (`review`). Solo cuentan tarjetas que forman parte de la carga del día del mazo seleccionado, incluidos sus submazos descendientes. No incluyen tarjetas asignadas a días posteriores ni duplican una tarjeta que ya tenga una tarea pendiente en la lista.
- **Cada vez que se responde una tarjeta pendiente y la respuesta queda guardada correctamente**, se retira esa aparición de la lista pendiente y el indicador de su categoría de origen baja en una unidad, incluso cuando la tarjeta permanece en la misma fase algorítmica. Este decremento refleja que esa tarea pendiente ya se ha atendido; no depende de que la tarjeta cambie de fase. No se debe incrementar automáticamente otra categoría solo porque haya cambiado la fase.
- Si la respuesta programa un nuevo paso corto de aprendizaje o reaprendizaje (menos de 24 horas) que vence dentro del mismo día efectivo, la tarjeta puede volver a incorporarse a la lista cuando llegue ese vencimiento. En ese momento se suma una unidad al indicador de la fase que tenga entonces. Si el nuevo vencimiento queda fuera del día efectivo actual, no se vuelve a contar en la sesión de hoy: aparecerá al generar la lista del día que corresponda. Una tarjeta nunca puede figurar dos veces simultáneamente como pendiente.
- Al completar la lista del día, los tres indicadores de pendientes llegan a cero. No mostrar un contador de posición del tipo «1/124» ni sustituir estos indicadores por una numeración de tarjeta. Al cambiar el día efectivo, generar la nueva lista y recalcular los indicadores desde ella.
- El decremento se produce únicamente después del commit atómico confirmado en IndexedDB. Si falla el guardado, el indicador no baja y la tarjeta continúa pendiente. Un doble clic, reintento o evento repetido no puede descontar dos veces la misma aparición; usar `operationId` y la identidad de la tarea pendiente.
- Incluir pruebas automatizadas para cada transición de la tabla de biblioteca, para el decremento de pendientes tras cada respuesta guardada, para la reentrada de pasos cortos cuando vencen el mismo día, para el cambio de día, para suspensión/reactivación y resolución de conflictos, para mazos con submazos anidados y para recarga de la página después de una respuesta. Verificar que los indicadores coinciden con la lista diaria real, llegan a cero al completarla y nunca presentan valores negativos, duplicados ni decrementos dobles.
- Respetar los nombres, orden y jerarquía de mazos y submazos importados. Los submazos se expanden o contraen mediante un control de flecha independiente. Pulsar el nombre o el resto de la fila de cualquier mazo abre directamente su sesión de estudio; no debe aparecer una pantalla intermedia de detalle del mazo.
- La barra superior contiene la identidad visual de Monkey y los controles de búsqueda, sincronización y menú. Debe mantenerse visible y compacta, especialmente en móvil.
- La lupa abre directamente el buscador, con el campo de búsqueda disponible para escribir sin pasar por una pantalla o pestaña intermedia. El buscador permite localizar mazos y tarjetas conforme a las capacidades definidas en el apartado 14.
- El botón de sincronización permanece visible en la barra superior. Debe mostrar un estado visual discreto (por ejemplo, pendiente, sincronizando, sincronizado o error) y ejecutar la acción que corresponda a la versión: en V1, transferencia manual/importación-exportación cuando proceda; en V2, sincronización automática real según el apartado 12. No mostrar un estado de éxito si la operación no ha sido confirmada.
- El menú general no debe convertirse en una segunda navegación por pestañas. Debe reservarse para acciones secundarias y configuración.
- Puede existir una acción compacta para crear o importar mazos, pero no debe desplazar la biblioteca ni convertir la pantalla principal en un panel de controles.
- El diseño debe tener identidad propia y coherente con Test Bombero Madrid. Tomar como referencia funcional la claridad de una biblioteca de repetición espaciada, pero **no copiar exactamente la interfaz, distribución, tipografía, texturas, iconos ni estilo visual de Anki o AnkiDroid**.

La pantalla de estudio se abre al seleccionar un mazo y conserva un retorno sencillo a la biblioteca. No debe requerir una pestaña independiente ni una pantalla de información previa. La búsqueda y el estudio son vistas contextuales de la misma experiencia, no secciones permanentes de navegación por pestañas.

#### 2.1.2. Presentación visual de la sesión de estudio

La vista de estudio debe priorizar la tarjeta y reducir al mínimo los elementos auxiliares, tomando como referencia funcional la distribución de la captura aportada por el usuario, sin copiar la identidad visual de Anki/AnkiDroid.

- En la zona superior se identifica el mazo o submazo que se está estudiando. No mostrar el número de tarjeta dentro de la sesión (por ejemplo, «Tarjeta 18 de la sesión»), ni numeración equivalente, ni una cabecera de progreso por posición.
- Debajo de la barra superior, alineados a la izquierda, mostrar únicamente los tres indicadores numéricos de tarjetas que quedan pendientes en la lista del día del mazo seleccionado: nuevas en azul, aprendizaje/reaprendizaje en rojo y revisión en verde. Son pendientes restantes de la sesión diaria, no totales de fase de la biblioteca. Aplicar las reglas de cálculo, decremento tras guardado, reentrada de pasos cortos y agregación jerárquica del apartado 2.1.1. No mostrar cifras fijas ni numeración de posición del tipo «1/124». No añadir etiquetas, leyendas ni texto explicativo junto a ellos.
- La pregunta se presenta centrada en el espacio principal. Al revelar, mostrar la respuesta debajo de la pregunta, separada por una línea horizontal fina. No insertar el rótulo «Respuesta», ni una pregunta adicional como «¿Cómo de bien la recordabas?» o equivalente.
- Antes de revelar, solo aparece la acción «Mostrar respuesta». Después de revelar, sustituirla por una fila inferior de exactamente tres botones: «Otra vez», «Difícil» y «Bien». No incluir un botón «Fácil» ni ninguna cuarta valoración.
- Cada uno de esos tres botones debe contener en su interior el intervalo que se programaría al pulsarlo, situado encima del nombre de la valoración. El intervalo no debe mostrarse fuera del botón, debajo de él ni en un texto auxiliar independiente. Los tres botones deben ocupar de forma equilibrada el ancho disponible y permanecer en la zona inferior de la vista, con adaptación a pantallas móviles.
- Los intervalos mostrados deben calcularse dinámicamente a partir de la fase, el paso, el intervalo nominal, la configuración del mazo y las reglas del apartado 8. No usar tiempos de ejemplo fijos en producción ni inventar intervalos. Ejemplos verificables: en el primer paso de aprendizaje de una tarjeta nueva, Otra vez = 15 min, Difícil = 12 h y Bien = 1 d; en revisión normal con intervalo nominal de 15 días, Otra vez = 15 min (entrada en reaprendizaje), Difícil = 14 d y Bien = 16 d. El texto visible debe corresponder al vencimiento/intervalo que realmente se guardará.
- Los botones de valoración deben ser compactos y rectangulares, con esquinas discretamente redondeadas: no cuadrados, circulares, elípticos ni con forma de cápsula. Reducir altura y relleno para que no dominen la tarjeta. El intervalo se muestra encima del nombre de la valoración; ambos textos deben ser relativamente pequeños, de peso regular o medio, sin negrita excesiva y con poca separación vertical entre ellos. Mantener los tres botones equilibrados y legibles en móvil.
- Los botones solo aparecen después de revelar la respuesta. Las pulsaciones ejecutan la transición exacta del algoritmo y actualizan de forma atómica el estado de la tarjeta y los contadores; no debe existir una valoración separada o una segunda confirmación.
- No mostrar en esta vista un rótulo adicional de fase, instrucciones redundantes ni un bloque de «Última acción» o actividad reciente. La tarjeta debe conservar un área amplia y despejada, con pregunta y respuesta visualmente diferenciadas.

### 2.2. Compatibilidad con GitHub Pages

Todo debe funcionar bajo `/test-bombero/`: rutas internas, carga de recursos, imports, Service Worker, manifest, cachés, navegación y recarga. No usar rutas absolutas a la raíz del dominio.

### 2.3. Autenticación

Reutilizar Firebase Authentication existente. No crear un segundo sistema de usuarios. Cada usuario tiene sus propios datos, progreso, configuración y dispositivos.

## 3. Restricciones técnicas y económicas

Todo dentro del plan gratuito Spark. Prohibido depender de Firebase Storage, Cloud Functions, servicios que exijan Blaze, servicios externos o servidores de pago, o procesamiento obligatorio en la nube.

### 3.1. Capacidad de referencia

- Colección de referencia: unas 10.000 tarjetas y 105 MB.
- Hasta 1.000 respuestas diarias por usuario (referencia, no límite rígido).
- Escenarios: 1, 10 y 40 usuarios activos; hasta 40.000 respuestas diarias globales.
- Hasta 5 dispositivos vinculados por usuario para dimensionar (16.5).

Las respuestas se procesan en local. Nunca una escritura en Firestore por respuesta.

### 3.2. Límites de Firestore

Referencias a verificar en la documentación oficial vigente antes de implementar: 1 GiB de almacenamiento, 50.000 lecturas, 20.000 escrituras y 20.000 eliminaciones diarias, 10 GiB de transferencia mensual, 1 MiB por documento, una base de datos gratuita por proyecto.

**La cuota es del proyecto, no de Monkey:** la comparten todas las secciones de Test Bombero Madrid (ranking, estadísticas, etc.). Gestionar errores de cuota e indisponibilidad: el estudio nunca depende de Firestore.

### 3.3. Presupuesto de Firestore (V2)

El cumplimiento se demuestra con un modelo de consumo completo, no con el cálculo de paquetes (40.000 / 100 = 400 escrituras es solo la base).

Calcular por separado:

- **Escrituras:** paquetes, registro y actividad de dispositivos, fragmentos y manifiestos de instantáneas, activaciones, leases de compactación, reconciliaciones excepcionales.
- **Eliminaciones:** paquetes compactados, instantáneas retiradas.
- **Lecturas:** metadatos de control, paquetes nuevos de cada flujo, fragmentos y manifiestos, recuperación de dispositivos, listados de dispositivos.
- **Almacenamiento:** paquetes sin compactar, instantánea activa y anterior, metadatos, índices.
- **Transferencia:** descarga de paquetes e instantáneas, recuperaciones y reintentos.

Escenarios: 1, 10 y 40 usuarios × 1, 2 y 5 dispositivos por usuario, incluida la primera sincronización y la recuperación de un dispositivo inactivo.

**Margen:** el escenario máximo debe consumir menos del 50 % de cada cuota **después de descontar el consumo actual medido del proyecto** (apartado 4). Instrumentar las operaciones y contrastar con un proyecto Firebase de pruebas. Si se supera el presupuesto, rediseñar antes de publicar.

**Ante errores de cuota o indisponibilidad:** conservar todas las operaciones locales, marcar la sincronización como limitada, no borrar nada, backoff exponencial con jitter, sin reintentos continuos, reanudar cuando el servicio lo permita.

### 3.4. Uso de Firestore

Solo para: metadatos de sincronización, paquetes de operaciones, registro de dispositivos, control de revisiones e instantáneas compactadas. Nunca la colección completa ni multimedia. Nunca un documento por respuesta.

Excluir de los índices automáticos los campos de payload. Usar consultas incrementales por secuencia y listeners dirigidos; sin sondeos ni heartbeat por minuto. Actualizar la actividad del dispositivo solo al completar sincronizaciones.

## 4. Auditoría previa obligatoria

Antes de modificar código:

1. Inspeccionar el repositorio completo.
2. Identificar framework y arquitectura.
3. Localizar la navegación y los componentes visuales reutilizables.
4. Localizar la inicialización de Firebase y la gestión de autenticación.
5. Revisar las reglas de Firestore.
6. Comprobar la configuración, el build y la publicación en GitHub Pages.
7. Identificar dependencias e incompatibilidades.
8. Localizar cualquier Service Worker y su ámbito.
9. Comprobar las bases de datos locales existentes.
10. **Medir el consumo actual de Firestore** (lecturas, escrituras, eliminaciones y almacenamiento diarios) de todas las secciones, y calcular el presupuesto disponible para Monkey.

Entregar un diagnóstico breve: componentes reutilizables, archivos a modificar y nuevos, riesgos para lo existente, plan de integración sin duplicar arquitectura, estrategia del Service Worker y presupuesto de Firestore disponible.

No sustituir ni reconstruir partes de la web que ya funcionan.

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

## 6. Almacenamiento local, aislamiento, migraciones y offline

### 6.1. IndexedDB

IndexedDB es el almacenamiento principal (Dexie.js permitido). Guarda: mazos, notas, tarjetas, campos, plantillas, etiquetas, estados, intervalos, fechas, estadísticas y acumuladores, configuración, índices de búsqueda, migraciones, procedencia de importaciones, tombstones, conflictos y resoluciones.

**Preparado para V2 desde V1.** Aunque la sincronización automática llegue en V2, V1 implementa ya:

- `deviceId` (UUID persistente) y secuencia monotónica propia.
- Registro local de operaciones: cada cambio de aprendizaje o contenido genera una operación con `operationId`, `sequenceId`, tipo, entidad, revisión de origen, fecha UTC, versión de formato y payload.
- Revisión de programación por tarjeta y revisión de contenido por nota, tarjeta, plantilla y mazo.
- Tombstones y `collectionId` con manifiesto de identidades.

Así V2 no necesita migrar masivamente los datos.

### 6.2. OPFS

OPFS para multimedia grande cuando esté disponible; archivos pequeños en IndexedDB si es más eficiente. Fallback a IndexedDB si no hay OPFS. Los medios conservan identificadores y referencias.

### 6.3. Aislamiento por usuario

Una base por UID (`monkey_user_${uid}`) y directorios OPFS por UID. Al cambiar de cuenta: detener operaciones en memoria, cerrar la base anterior, limpiar estado de interfaz y cachés en memoria, abrir la del nuevo UID. Cerrar sesión no borra datos locales.

Ninguna cuenta puede ver datos de otra; el aislamiento se aplica en toda consulta. Es aislamiento lógico, no una barrera frente a quien tenga acceso técnico al navegador. Los datos remotos se protegen con reglas basadas en `request.auth.uid`.

### 6.4. Persistencia y cuota compartida

Solicitar `navigator.storage.persist()`. Mostrar espacio usado, cuota y estado de persistencia. No prometer conservación permanente: informar del riesgo y ofrecer copias `.monkey`. Nunca borrar datos del usuario para liberar cuota.

La cuota es del origen `https://mefolloalbarbas.github.io`, compartida con otras secciones, cachés del Service Worker y otras cuentas del mismo navegador. Presentar `estimate()` como cifra global del origen y mantener aparte un cálculo interno del espacio que usa Monkey. Antes de importar o migrar, comprobar la cuota global y el espacio adicional necesario; no asumir que seguirá disponible hasta el final.

### 6.5. Guardado atómico de respuestas

Cada respuesta es una operación lógica. Una única transacción de IndexedDB actualiza: estado de la tarjeta, fase, paso, intervalo nominal, fecha teórica, fecha planificada, revisión de programación, historial, acumuladores, contadores diarios y la operación en el registro local con su `operationId`. Todo o nada.

- Generar el `operationId` antes de empezar; descartar duplicados por doble clic, reintento o evento repetido.
- Deshabilitar los botones mientras se procesa.
- Confirmar en la interfaz solo tras el commit.
- Si falla: no cambiar el estado visible ni las estadísticas en memoria, no retirar la tarjeta de la sesión, informar y permitir reintentar sin duplicar.
- Tras un cierre posterior al commit, al reabrir se recupera el estado y la operación sigue registrada.
- El commit local basta: la sincronización nunca es requisito para considerar guardada una respuesta.

### 6.6. Migraciones de IndexedDB

Versionar desde el principio: esquema de IndexedDB, modelo de datos, algoritmo (si afecta a la estructura), índices y formato de operaciones. Migraciones numeradas, secuenciales, reproducibles y registradas.

**Estructurales pequeñas:** en `onupgradeneeded`, atómicas, sin transformaciones masivas.

**Grandes de datos:** nueva generación; registrar ID, versión de origen y destino; procesar por bloques en transacciones cortas; guardar progreso y permitir reanudar; validar conteos, referencias y hashes; comprobar lectura; cambiar `activeGeneration` en una transacción corta; conservar la anterior durante un periodo de seguridad y borrarla solo tras verificar la nueva. Usan los mismos estados persistentes que la importación (5.7.1).

Durante una migración grande: bloqueo exclusivo entre pestañas y modo de mantenimiento visible; se puede consultar, no modificar. Si falla o se cierra el navegador, sigue activa la generación anterior y se puede reanudar o revertir. Antes de una migración potencialmente destructiva, comprobar espacio para ambas generaciones y ofrecer una exportación de seguridad.

### 6.7. Compatibilidad de archivos `.monkey`

Cada archivo lleva su versión de formato. Al abrir uno antiguo: validar versión, comprobar migrador, migrar en zona temporal, verificar y restaurar solo después. Sin migrador: informar; nunca conversiones aproximadas.

### 6.8. Funcionamiento sin conexión

Tras un primer inicio de sesión online, Monkey permite sin conexión: abrir, consultar mazos, estudiar, responder, aplicar el algoritmo, ver estadísticas, usar el planificador, buscar, editar y añadir tarjetas, y acumular operaciones. No se permite el primer inicio de sesión sin conexión.

## 7. Service Worker y caché de aplicación

### 7.1. Integración con el existente

Un Service Worker controla todas las páginas de su ámbito, no solo Monkey. **Prohibido registrar, sustituir o modificar un Service Worker hasta haber auditado el actual y aprobado la estrategia de integración.** Nunca dos Service Workers incompatibles en el mismo ámbito. Si ya existe uno, integrar Monkey en él o usar un ámbito más específico si la arquitectura lo permite. Ámbito máximo: `/test-bombero/`, con rutas relativas.

### 7.2. Precaché y estrategias

Precaché con manifiesto versionado: HTML principal, JS, CSS, fuentes, iconos, imágenes de interfaz, manifest y estáticos imprescindibles.

| Recurso | Estrategia |
| --- | --- |
| App shell y navegación | Red primero, fallback local |
| Estáticos versionados | Caché primero |
| Estáticos no versionados | Actualización controlada |
| Firebase y endpoints remotos | Sin caché |
| Tarjetas y progreso | IndexedDB, nunca Cache API |

Nunca en cachés generales: tokens, respuestas privadas de Firestore, datos personales ni operaciones de sincronización.

### 7.3. Versionado y actualización

Al activar una versión nueva, borrar solo cachés antiguas propias cuya retirada no afecte a otras secciones; nunca cachés ajenas. Si hay actualización mientras se estudia, importa o migra: no interrumpir, avisar, esperar a que terminen las operaciones críticas y permitir recargar de forma controlada.

## 8. Algoritmo propio de repetición espaciada

Algoritmo propio; no implementar SM-2 ni FSRS. Tres respuestas: **Otra vez**, **Difícil**, **Bien**. Sin «Fácil» ni multiplicadores de facilidad. Intervalo máximo: 16 días.

### 8.1. Estados de la tarjeta

| Campo | Valores |
| --- | --- |
| `phase` | `new`, `learning`, `review`, `relearning` |
| `stepIndex` | Índice en la escalera de aprendizaje o reaprendizaje |
| `nominalInterval` | Días (revisión) o duración del paso |
| `frozenInterval` | Intervalo nominal congelado durante el reaprendizaje |
| `suspended`, `orphan` | Marcas independientes de la fase (14.11, 5.4) |

### 8.2. Fase inicial de aprendizaje

Escalera por defecto (índices 0 a 16): `15 min (0) → 12 h (1) → 1 d (2) → 2 d (3) → … → 15 d (16)`.

Una tarjeta `new` utiliza virtualmente el índice 0 al mostrarse por primera vez. Al guardar su primera respuesta, cambia a `phase = learning`, inicializa `stepIndex = 0` y aplica en la misma transacción la transición correspondiente: Otra vez mantiene el índice 0; Difícil pasa al índice 1; Bien pasa al índice 2.

- **Otra vez:** desde cualquier índice, volver a `stepIndex = 0` y programar 15 min.
- **Difícil:** si la tarjeta está en el índice 0, avanzar al índice 1 y programar 12 h. Si está en un índice k > 0, permanecer en k y repetir la duración de ese paso. Por tanto, en el primer paso, Difícil = 12 h; en los pasos siguientes, Difícil repite el paso actual.
- **Bien:** si la tarjeta está en el índice 0, avanzar directamente al índice 2 y programar 1 d, saltándose el paso de 12 h. Si está en un índice k ≥ 1, avanzar a k + 1. Desde el último paso (15 d, índice 16), graduar directamente a revisión con intervalo de 16 días; no existe un paso adicional de 16 días.

En el primer paso de una tarjeta nueva, las tres opciones quedan fijadas exactamente así: **Otra vez = 15 min; Difícil = 12 h; Bien = 1 d**. Los intervalos de cada botón deben derivarse de estas transiciones, no calcularse por una fórmula visual independiente.

### 8.3. Revisión normal

- **Otra vez:** pasa a `relearning` y congela el intervalo nominal anterior en `frozenInterval`.
- **Difícil:** intervalo − 1 día, mínimo 1.
- **Bien:** intervalo + 1 día, máximo 16.

### 8.4. Reaprendizaje

Un único paso por defecto, de 15 minutos, con configuración independiente de la fase inicial. El intervalo anterior permanece congelado.

- **Otra vez:** repetir el paso de 15 minutos.
- **Difícil:** volver a revisión con intervalo H.
- **Bien:** volver a revisión con intervalo G.

### 8.5. Fórmulas del reaprendizaje

Siendo I el intervalo congelado, y roundHalfUp el redondeo convencional con los medios hacia arriba:

```latex
H = \min\left(I,\ \max\left(\min(3, I),\ \mathrm{roundHalfUp}\left(\tfrac{3I}{16}\right)\right)\right)
```

```latex
G = \min\left(I,\ \max\left(\min(3, I),\ H + 1,\ \mathrm{roundHalfUp}\left(\tfrac{10I}{16}\right)\right)\right)
```

El nuevo intervalo nunca supera el anterior; si el anterior lo permite, el suelo es 3 días.

| I | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H | 1 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| G | 1 | 2 | 3 | 4 | 4 | 4 | 4 | 5 | 6 | 6 | 7 | 8 | 8 | 9 | 9 | 10 |

Pruebas unitarias obligatorias para todos los valores enteros de 1 a 16.

### 8.6. Configuración

Configuración global con modificaciones parciales por mazo; los submazos heredan salvo configuración propia. Cambiar la configuración no recalcula las tarjetas en revisión. Las tarjetas nuevas y las que empiezan una fase usan la configuración vigente.

Si la escalera cambia con una tarjeta en aprendizaje, conserva su `stepIndex` y su vencimiento actual; la siguiente respuesta usa la escalera vigente. Si el índice queda fuera de la nueva escalera, Bien la gradúa a 16 días.

### 8.7. Versionado del algoritmo por tarjeta

Cada tarjeta guarda: `schedulerAlgorithmVersion`, `calendarConfigVersion`, estado, intervalo nominal, fecha teórica, fecha planificada, instante de la última respuesta, revisión de programación y `operationId` que generó la programación.

Una actualización de Monkey nunca recalcula automáticamente las tarjetas: conservan su programación hasta la siguiente respuesta, que aplica la versión vigente. Al cambiar las transiciones de aprendizaje, incrementar `schedulerAlgorithmVersion`. Las tarjetas de versiones anteriores mantienen su vencimiento ya guardado; la siguiente respuesta se procesa con las reglas de la versión vigente. Si hace falta transformar programaciones antiguas, migración explícita: definir el cambio, identificar tarjetas afectadas, explicar consecuencias, copia de seguridad, migración temporal, verificación y posibilidad de revertir. Lo mismo para cambios de calendario.

## 9. Calendario, fechas e intervalos efectivos

### 9.1. Calendario semanal

| Día | Opciones | Factor |
| --- | --- | --- |
| Lunes a viernes | Completa | 1 |
| Sábado | Completa o reducida | 1 o 0,5 |
| Domingo | Completa, reducida o descanso | 1, 0,5 o 0 |

Los días reducidos son efectivos; los de descanso no. Estudiar voluntariamente en un día de descanso está permitido, pero no lo convierte en efectivo ni cambia la capacidad.

### 9.2. Cálculo desde la respuesta real

Los intervalos se cuentan desde la respuesta real, no desde el vencimiento teórico.

- **Pasos menores de 24 h:** instante de respuesta + duración del paso, en tiempo real (15 min y 12 h). Los días de descanso no los alteran.
- **Intervalos de 24 h o más:** en días efectivos. El día de la respuesta no cuenta; el primer día efectivo posterior es el día 1. Se saltan los días de descanso. El vencimiento es siempre a las **00:00 locales** de la fecha resultante; nunca se suman 24 h a la hora de respuesta.

| Respuesta | Intervalo | Configuración | Vencimiento |
| --- | --- | --- | --- |
| Viernes 23:55 | 1 día | Sábado efectivo | Sábado 00:00 |
| Viernes 14:30 | 1 día | Sábado efectivo | Sábado 00:00 |
| Viernes 23:55 | 2 días | Sábado efectivo, domingo descanso | Lunes 00:00 |
| Sábado 12:00 | 1 día | Domingo descanso | Lunes 00:00 |
| Domingo 16:00 | 1 día | Domingo y lunes efectivos | Lunes 00:00 |

El vencimiento a las 00:00 es deliberado. El intervalo nominal no se ajusta para compensarlo.

### 9.3. Fecha teórica, fecha planificada y retraso

- **Fecha teórica:** resultado del algoritmo; solo cambia con una respuesta.
- **Fecha planificada:** día operativo asignado por el planificador; puede moverse.
- **Retraso:** días efectivos transcurridos desde el día local de la fecha teórica hasta hoy.

Un paso de 12 h que vence el domingo de descanso a las 10:00 está disponible desde esa hora y se puede estudiar voluntariamente. Si no se estudia, su fecha teórica sigue siendo el domingo a las 10:00, su fecha planificada es el lunes y su retraso cuenta desde el domingo.

Si un cambio de calendario convierte una fecha teórica existente en descanso, la fecha teórica y el intervalo nominal no cambian: solo se desplaza la planificada al siguiente día efectivo.

### 9.4. Cambios de calendario

Se aplican a los intervalos que se calculen desde ese momento. No recalcular los vencimientos existentes. Registrar la versión de calendario de cada programación.

### 9.5. Zona horaria de la cuenta

Configuración estable de la cuenta, no del dispositivo. Por defecto `Europe/Madrid`, guardada como identificador IANA y usada por todos los dispositivos. Cambiarla es una acción explícita que no modifica el historial. Instantes en UTC; días de calendario interpretados en la zona de la cuenta. Usar una biblioteca fiable o Temporal si está disponible. Probar cambios de horario de verano e invierno y horas locales ambiguas o inexistentes.

## 10. Planificador de repasos

El planificador asigna cada tarjeta pendiente a un día efectivo sin superar la capacidad, atiende primero lo más antiguo y muestra una previsión de 16 días. Este apartado es la especificación cerrada: el desarrollador la implementa y la valida con las simulaciones de 10.11, sin añadir criterios propios.

### 10.0. Unidad de capacidad

La capacidad se mide en **respuestas** (cada pulsación de Otra vez, Difícil o Bien). Para asignar tarjetas, el planificador usa el coste estimado de cada una:

| Tipo | Coste estimado |
| --- | --- |
| Revisión o paso de aprendizaje de 24 h o más | Media móvil observada de respuestas por tarjeta de ese tipo en un día; inicial 1,15 |
| Tarjeta nueva | Media móvil observada de respuestas el día de su introducción; inicial 3 |

Mantener contadores diarios separados: respuestas, tarjetas distintas estudiadas, tarjetas nuevas introducidas y tarjetas pendientes.

### 10.1. Capacidad adaptativa

- `capacityTarget`: objetivo del usuario, inicial 1.000 respuestas.
- `capacityAdaptive`: actividad habitual observada (no una capacidad máxima demostrada), inicial 1.000.

**Jornada válida**, si se cumplen las tres condiciones:

1. Es un día efectivo (factor mayor que 0).
2. La carga pendiente según la **fecha teórica** (vencidas, atrasadas y las que corresponden a ese día, aunque el planificador las haya desplazado), medida en coste estimado, es al menos el 80 % de `capacityTarget × factor del día`.
3. No hubo una incidencia técnica registrada automáticamente por la aplicación (fallo de guardado, importación o migración que bloqueó el estudio, aplicación no disponible). El usuario no puede marcar incidencias a mano.

**Valor observado** = respuestas completadas / factor del día. No se exige terminar la carga: 900 disponibles y 400 completadas es una jornada válida con valor 400.

El usuario puede seguir estudiando más allá de lo asignado mientras haya carga teóricamente vencida; esas respuestas cuentan. La actividad nunca queda limitada a lo asignado por el planificador.

**Actualización:** cada 7 días naturales, con los últimos 14 días efectivos. Si hay al menos 5 jornadas válidas:

```latex
\text{capacityAdaptive} = \mathrm{round}\left(\mathrm{clamp}\left(\mathrm{mediana},\ 0{,}90\,A,\ 1{,}10\,A\right)\right),\quad \le \text{capacityTarget}
```

siendo A el valor vigente. Con menos de 5 jornadas válidas, se conserva A.

**Capacidad operativa del día** = floor(min(capacityTarget, capacityAdaptive) × factor del día).

### 10.2. Separación de conceptos

Tres decisiones distintas: a qué día pertenece cada tarjeta (asignación, 10.3), en qué orden se presenta dentro del día (10.7) y cuál es su estado algorítmico (8.1). `is:learn` sigue identificando todas las tarjetas en aprendizaje, sea cual sea su categoría de presentación.

### 10.3. Asignación diaria

Al inicio de cada día local (primera apertura después de las 00:00), el planificador fija la **lista del día**:

1. Reservar el coste de los pasos de aprendizaje y reaprendizaje menores de 24 h que vencen hoy o ya vencieron.
2. Asignar las tarjetas con fecha teórica anterior o igual a hoy (revisiones y pasos de 24 h o más), en orden estricto por fecha teórica más antigua y, a igualdad, por identificador estable, hasta agotar la capacidad operativa.
3. Si queda capacidad y algún día de la previsión está sobrecargado, adelantar tarjetas según 10.4.
4. Con la capacidad sobrante, introducir tarjetas nuevas según 10.8.
5. Las tarjetas vencidas que no caben quedan con fecha planificada en el siguiente día efectivo y vuelven a entrar en el paso 2 al día siguiente, por su fecha teórica.

Ninguna tarjeta desaparece por falta de capacidad. La fecha teórica nunca cambia por planificar.

**Previsión de 16 días:** se simula aplicando los pasos 2 a 5 día a día con las fechas teóricas actuales. No intenta predecir respuestas futuras; es orientativa y solo la lista del día queda comprometida.

### 10.4. Adelanto

Se pueden adelantar revisiones normales y pasos de aprendizaje o reaprendizaje de 24 h o más. Nunca tarjetas nuevas ni pasos menores de 24 h.

```latex
\text{Adelanto máximo (días efectivos)} = \min\left(2,\ \lfloor 0{,}20 \times I \rfloor\right)
```

Con I = intervalo nominal en días. Intervalos menores de 5 días: sin adelanto. Nunca superar la capacidad del día receptor.

| I | 4 | 5 | 6 | 8 | 10 | 12 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Adelanto máximo | 0 | 1 | 1 | 1 | 2 | 2 | 2 |

El adelanto cambia la fecha planificada, no el intervalo nominal ni la fecha teórica. Si una tarjeta adelantada no se estudia, al día siguiente su fecha planificada se anula y vuelve al proceso de 10.3 con su fecha teórica intacta: no se considera atrasada hasta que esta pase.

### 10.5. Estabilidad

- La lista del día no se reorganiza durante el día.
- Una respuesta solo recalcula la tarjeta respondida: su nueva fecha teórica entra en la previsión sin mover las demás.
- **Indicador de tarjetas pendientes:** en la pantalla de estudio, los contadores azul, rojo y verde representan las tarjetas que siguen pendientes en la lista comprometida del día, agrupadas por la fase que tienen al entrar en esa tarea. Al confirmar una respuesta, se elimina la tarea atendida y baja en una unidad el indicador de su categoría de origen, aunque la tarjeta permanezca en la misma fase. Un paso corto de aprendizaje/reaprendizaje que venza más tarde ese mismo día puede volver a entrar en la lista al llegar su vencimiento y aumentar entonces el indicador de su categoría. No se altera por ello la lista de las demás tarjetas. La biblioteca mantiene sus contadores independientes de estado algorítmico (2.1.1).
- El indicador se reconstruye desde la lista diaria y el estado persistido; no se mantiene como un número aislado. Solo cambia tras un commit confirmado. Una respuesta fallida no reduce el indicador, y una misma tarea identificada por `operationId` nunca se descuenta dos veces.
- La previsión completa se recalcula solo al cambiar el día local, al cambiar el calendario o la capacidad, al importar, restaurar o recibir cambios masivos, o a petición del usuario.
- Si se modifica la fecha planificada de una tarjeta ya comprometida, registrar la anterior y la nueva.

### 10.6. Atraso y déficit

El orden estricto por fecha teórica de 10.3 impide que las tarjetas recién vencidas desplacen a las antiguas. Con atraso, las tarjetas nuevas solo reciben la capacidad sobrante, salvo el mínimo diario de 10.8.

Calcular cada día: atraso pendiente, vencimientos del día, capacidad operativa y evolución prevista del atraso en 16 días. Si el atraso no baja en la previsión, mostrar el déficit con cifras (entrada media diaria frente a capacidad). Mostrar una fecha de recuperación solo si la simulación la alcanza; nunca una previsión ficticia.

### 10.7. Orden de presentación

| Categoría | Incluye | Orden |
| --- | --- | --- |
| 1. Pasos cortos | Aprendizaje y reaprendizaje con paso menor de 24 h ya vencido | Instante real de vencimiento, del más antiguo al más reciente |
| 2. Atrasadas | Revisiones y pasos de 24 h o más con fecha teórica anterior a hoy | Antigüedad; a igualdad, mayor dominio; después identificador estable |
| 3. De hoy | Revisiones y pasos de 24 h o más con fecha teórica de hoy, y adelantadas | Mayor dominio; después fecha teórica; después identificador estable |
| 4. Nuevas | Introducidas hoy según 10.8 | Prioridad de mazo y posición de origen, salvo otro orden elegido por el usuario |

Las tarjetas de la categoría 1 se intercalan en cuanto vencen durante la sesión. El índice de dominio nunca pospone indefinidamente una tarjeta atrasada.

### 10.8. Tarjetas nuevas

- Límite global inicial: 20 al día. Cada mazo hereda el límite, define uno propio o lo fija en 0. Ningún límite de mazo permite superar el global.
- **Reparto entre mazos:** rotación, una tarjeta por turno, siguiendo la prioridad de mazos del usuario (por defecto, el orden del árbol de mazos), respetando el límite de cada mazo, el global y la capacidad sobrante. Dentro de cada mazo, por posición de origen.
- **Mínimo diario con atraso:** configurable, por defecto 0. Si es mayor que 0, esas tarjetas se reservan antes del paso 2 de 10.3.
- La introducción cuenta al presentar la tarjeta por primera vez, no por sus respuestas. Guardar la fecha de introducción en la zona horaria de la cuenta y una operación de introducción con identificador único.
- Con dos dispositivos sin conexión puede superarse temporalmente el límite. Al sincronizar: unificar por identificador, no revertir tarjetas ya presentadas, informar del exceso y descontarlo de las siguientes introducciones.

### 10.9. Sesiones parciales

Las tarjetas no respondidas siguen pendientes, sin duplicarse, sin considerarse respondidas y sin cambiar su intervalo nominal. Al día siguiente entran por su fecha teórica, como atrasadas. Las tarjetas ya respondidas conservan su nuevo estado y paso. Las sesiones parciales cuentan para la actividad observada.

### 10.10. Función objetivo

Prioridades, por orden: no perder ni duplicar tarjetas; no superar la capacidad operativa; no adelantar fuera de límites; reducir el atraso; atender primero lo más antiguo; no mover fechas teóricas; evitar sobrecargas futuras; respetar los límites de tarjetas nuevas.

### 10.11. Validación obligatoria antes de implementar

Entregar pseudocódigo y simulaciones reproducibles, con semilla fija, de al menos 60 días, que cubran:

- 500, 1.000 y 1.500 tarjetas atrasadas con capacidades de 500, 1.000 y 1.500 respuestas.
- Carga inferior, igual y superior a la capacidad.
- Varios días de descanso seguidos, sábados y domingos reducidos.
- Sesiones incompletas y estudio extra por encima de lo asignado.
- Decremento del indicador de pendientes tras cada respuesta confirmada, incluidas respuestas que mantienen la misma fase; reentrada de pasos cortos al vencer durante el mismo día; cero al completar la lista; recuperación correcta tras recargar.
- Tarjetas nuevas en varios mazos con límites distintos y mínimo diario.
- Pasos de aprendizaje pendientes al cambiar de día.
- Actualización semanal de la capacidad adaptativa: subida tras una bajada, límite del 10 %, jornadas reducidas y jornadas excluidas.

Comprobar en cada simulación que ninguna tarjeta se pierde ni se duplica, que nunca se supera la capacidad y que ninguna tarjeta atrasada se pospone indefinidamente.

## 11. Dominio y estadísticas

### 11.1. Índice de dominio

Valor de cada respuesta: Otra vez = 0; Difícil = 0,5; Bien = 1.

- **R (reciente):** media ponderada de las últimas 10 respuestas, con pesos 1; 0,9; 0,8; …; 0,1 desde la más reciente. Con menos de 10, se divide por la suma de los pesos usados.
- **H (histórico):** suma de valores / total de respuestas, a partir de los acumuladores de 11.2.
- **C (confianza):** min(1, total de respuestas / 10).

```latex
D = \mathrm{round}\left(50 + C \times \left(100 \times (0{,}65\,R + 0{,}35\,H) - 50\right)\right)
```

Sin respuestas, D = 50. D siempre está entre 0 y 100; con un solo Bien vale 55. Tendencia (R − H) y regularidad se muestran como estadísticas aparte y no alteran D.

El índice de dominio es independiente del algoritmo: no modifica intervalos ni vencimientos. Solo ordena dentro de las categorías 2 y 3 de 10.7.

### 11.2. Conservación de estadísticas

Por tarjeta:

- Acumuladores permanentes: total de respuestas, total de Otra vez, Difícil y Bien, suma de valores, fallos en revisión normal (distintos del total de Otra vez), fecha de primera respuesta, fecha y tipo de la última respuesta.
- Historial de las últimas 10 respuestas, con su `operationId`, dispositivo e instante.

Los acumuladores nunca se reconstruyen solo a partir del historial de 10. Se actualizan en la misma transacción que la respuesta (6.5), y el `operationId` impide contar dos veces una operación repetida o recibida de otro dispositivo.

Estadísticas generales: respuestas, tarjetas distintas, nuevas introducidas y aciertos por día; previsión de 16 días; atraso; distribución de intervalos y de dominio.

## 12. Sincronización entre dispositivos (V2)

Local-first: cada dispositivo trabaja con su IndexedDB y publica su registro de operaciones. Firestore es un medio de intercambio, no el almacenamiento de la colección. La conservación de paquetes depende de una sola condición: estar incorporados en una instantánea activa y validada. No hay destinatarios ni confirmaciones por receptor.

### 12.0. Estructura remota

```
users/{uid}/devices/{deviceId}
users/{uid}/streams/{deviceId}/batches/{batchId}
users/{uid}/sync/control
users/{uid}/snapshots/{snapshotId}
users/{uid}/snapshots/{snapshotId}/chunks/{chunkId}
```

`sync/control` guarda: instantánea activa, revisión remota, lease de compactación y token de fencing.

### 12.1. Operaciones y paquetes

Cada operación incluye: UID, `deviceId`, `sequenceId`, `operationId`, tipo de entidad, identificador de entidad, tipo de operación, revisión de origen, fecha UTC, versión de formato y payload. El `sequenceId` y la operación se crean en la misma transacción de IndexedDB que el cambio (6.5).

Tipos de operación: respuesta, introducción de tarjeta nueva, cambio de contenido, suspensión o reactivación, eliminación (tombstone), cambio de configuración y resolución de conflicto.

Un paquete agrupa operaciones consecutivas de un dispositivo e incluye: UID, `deviceId`, secuencia inicial y final, número de operaciones, versión de formato, marca temporal, hash SHA-256 y payload. Su `batchId` es determinista: `deviceId` + secuencia inicial.

**Límites:** máximo 100 operaciones; objetivo 200 KiB y nunca más de 400 KiB, medidos sobre la representación serializada real que se enviará, metadatos incluidos, comprobados antes de escribir. Una operación individual que supere el límite (por ejemplo, un cambio de plantilla grande) se divide en partes con identificador común, índice y total, y solo se aplica cuando están todas.

El paquete se forma y se guarda en local antes de enviarse: sus operaciones y su rango no cambian en los reintentos. Los paquetes publicados son inmutables.

### 12.2. Envío

Enviar al alcanzar 100 operaciones o 200 KiB, tras 60 s de inactividad con operaciones pendientes, al recuperar la conexión, al abrir Monkey y, como intento sin garantía, al pasar a segundo plano. Reintentos con backoff exponencial y jitter. Nunca bloquear el estudio.

Escribir con creación exclusiva (`create`), que falla si el documento ya existe. Si ya existe con el mismo hash, darlo por publicado; si existe con otro hash, error grave: detener la sincronización de ese flujo y avisar.

Cuando Firestore confirma la escritura, las operaciones del paquete se marcan como publicadas y pueden salir de la cola de envío. Siguen en el registro local hasta que una instantánea activa las incluya.

### 12.3. Recepción y cursores

Cada dispositivo guarda en IndexedDB un cursor `lastAppliedSeq` por cada dispositivo emisor: la última secuencia contigua recibida, validada y aplicada. Consulta solo los paquetes posteriores a su cursor. Aplica en orden; el cursor avanza solo tras el commit local. Si hay un hueco (por ejemplo, se reciben 1, 2, 4 y 5), el cursor se queda en 2 y las operaciones 4 y 5 esperan a la 3. Si los paquetes del hueco ya se compactaron, cargar la instantánea (12.9). Procesar dos veces un paquete no tiene efecto (idempotencia por `operationId`).

### 12.4. Conflictos de aprendizaje

Cada respuesta lleva la revisión de programación sobre la que se calculó.

- Las operaciones encadenadas dentro de un mismo flujo se aplican en secuencia sin conflicto.
- Dos respuestas de dispositivos distintos sobre la misma revisión de origen son un conflicto de programación.

En conflicto: conservar ambas respuestas y contarlas una vez cada una en estadísticas; conservar los dos estados resultantes; no aplicar uno sobre otro; marcar solo esa tarjeta (`is:conflict`); excluirla de la planificación hasta resolverla; pedir al usuario el estado final; registrar la resolución como operación con las operaciones que resuelve, el dispositivo y el instante. Si llega después otra operación concurrente no incluida, se vuelve a detectar. Nunca «la última escritura gana». Un conflicto no bloquea el resto de la colección.

### 12.5. Cambios de contenido

Notas, tarjetas, plantillas y mazos tienen revisión de contenido propia. Cada modificación incluye entidad, revisión de origen, nueva revisión, campos modificados, payload y `operationId`. Contenido y aprendizaje se reconcilian por separado.

1. Cambio en un solo dispositivo: aplicar.
2. Dos dispositivos cambian campos distintos de la misma nota: fusionar.
3. Dos dispositivos cambian el mismo campo: conflicto de contenido.
4. Dos dispositivos cambian la misma plantilla: conflicto de plantilla.
5. Una modificación que llega antes que la creación de su entidad espera a que llegue la creación.
6. Una modificación de una entidad con tombstone se conserva como obsoleta o como conflicto, según su revisión; nunca resucita la entidad.

Conservar todas las versiones implicadas hasta resolver; la resolución es una operación. Los cambios de contenido nunca alteran historial ni acumuladores. Antes de aplicar un cambio de plantilla, calcular y mostrar las notas y tarjetas afectadas, y no regenerar tarjetas sin validar sus identidades (5.4).

### 12.6. Identidad de colección

Cada colección tiene `collectionId` y un manifiesto de identidades estables (notas, tarjetas, plantillas y relaciones). Antes de aplicar una instantánea o una primera sincronización:

1. Verificar el `collectionId`.
2. Comparar manifiestos e identidades.
3. Detectar tarjetas locales sin estado remoto, estados remotos sin tarjeta local y versiones de contenido incompatibles.

Aplicar solo las correspondencias inequívocas. Los estados no reconciliados quedan en una zona temporal; nunca se descartan ni se interpretan como eliminaciones. El progreso nunca se aplica sobre una colección incompatible.

### 12.7. Primera sincronización y multimedia

La colección y los medios se transfieren por medios locales: paquete exportable (principal) o WebRTC con señalización por Firestore cuando sea viable. Nunca Firebase Storage. Verificar con hashes. Una sincronización no se declara completa si faltan medios o no se ha validado la compatibilidad de contenido y progreso.

### 12.8. Dispositivos

Registrar en `devices/{deviceId}`: nombre, plataforma, alta, `lastSeenAt` con hora de servidor (solo tras sincronizaciones satisfactorias) y estado. Un dispositivo es inactivo si han pasado **más de 40 días naturales** desde su última sincronización satisfactoria; con 40 exactos sigue activo. La inactividad se muestra, pero no desvincula, no borra datos ni revoca el acceso, y no bloquea la compactación.

**Desvinculación manual:** avisar antes de las consecuencias y de las operaciones pendientes; impide nuevas publicaciones de ese dispositivo; no borra sus datos locales.

### 12.9. Instantáneas

Contienen solo lo necesario para reconstruir el estado sincronizado: estado de aprendizaje por tarjeta, revisiones de programación y contenido, acumuladores, configuración, tombstones, conflictos pendientes, `collectionId` y el **vector de corte**: para cada dispositivo emisor, la última secuencia contigua incorporada. Nunca la colección completa ni multimedia.

Un corte solo avanza si todas las operaciones hasta esa secuencia se han recibido, validado y aplicado, sin huecos, y ninguna está descartada por un conflicto sin resolver.

**Fragmentación:** fragmentos de 200 KiB como máximo, cada uno con UID, identificador de instantánea, índice, total, versión de esquema, payload, SHA-256 y marca temporal. Un manifiesto con identificadores y hashes de fragmentos, hash global, vector de corte y versión.

**Presupuesto:** estimar tamaño por tarjeta, total para 10.000 tarjetas, número de fragmentos y coexistencia de dos generaciones. Si no cabe en el presupuesto de 3.3, rediseñar antes de activar.

### 12.10. Compactación y activación

Sin Cloud Functions, compacta cualquier cliente conectado y autorizado:

1. Obtener el lease de `sync/control` en una transacción, incrementando el token de fencing.
2. Leer la instantánea activa y los paquetes posteriores a su vector.
3. Calcular la instantánea candidata fuera de la transacción.
4. Escribir los fragmentos con un `snapshotId` nuevo, releerlos y verificar hashes; escribir el manifiesto candidato.
5. Activar en una transacción breve que compruebe: lease vigente, token de fencing, revisión remota esperada, integridad de fragmentos y vector incluido. Cambia el puntero de instantánea activa y la revisión.
6. Tras activar y verificar, eliminar por lotes los paquetes cuyo rango completo esté cubierto por el vector, y después la instantánea anterior.
7. Liberar el lease.

Las funciones de transacción son puras e idempotentes: sin efectos locales ni cambios de interfaz dentro. Si cualquier comprobación falla, se conservan la instantánea anterior y todos los paquetes. El proceso es reanudable tras un cierre. No se exige que todos los dispositivos hayan descargado los paquetes, y nunca se usa TTL.

### 12.11. Reactivación de un dispositivo inactivo

1. Conservar íntegras las operaciones locales.
2. Descargar la instantánea activa y verificar hashes, `collectionId` y vector.
3. Reconstruir el estado remoto en una generación local temporal.
4. Descartar las operaciones locales ya incluidas en el vector.
5. Reproducir las posteriores, comprobando su revisión de origen y detectando conflictos.
6. Aplicar los paquetes remotos posteriores al vector.
7. Validar y activar la generación temporal; después, publicar las operaciones locales pendientes y actualizar `lastSeenAt`.

Una operación local no publicada nunca se pierde por recibir una instantánea más reciente. Si la reconciliación falla, se mantienen la base anterior y las operaciones pendientes. Nunca sobrescribir el estado remoto con una base local antigua.

## 13. Copias de seguridad y restauración

Formato `.monkey`: ZIP con manifiesto, versiones y hashes. Incluye mazos, notas, tarjetas, campos, plantillas, etiquetas, multimedia, estados, intervalos, acumuladores e historial, configuración, identificadores, `collectionId`, procedencia, tombstones, versión de formato y de esquema, y versión de algoritmo y calendario de cada programación. Solo por acción explícita del usuario; nunca copias automáticas en la nube. En V1 es el mecanismo de transferencia entre dispositivos.

### 13.1. Restauración

Antes de tocar nada, generar un diagnóstico: estructura, hashes, manifiesto, versión y migrador, compatibilidad de algoritmo y calendario, duplicados e identidades repetidas, medios ausentes y conflictos.

- Archivo parcialmente corrupto: informar de qué partes son válidas; restaurar solo con confirmación expresa y marcando lo ausente.
- Restaurar como colección nueva (por defecto) o combinar con la existente mediante la reconciliación de 5.3.
- Mismo staging y activación que la importación (5.7); si falla, la colección anterior queda intacta.
- Los datos restaurados pertenecen al UID autenticado; un UID dentro del archivo es solo procedencia y no concede permisos.
- **V1 y dos dispositivos:** restaurar sustituye o se combina; no es sincronización bidireccional. Si ambas copias se modificaron por separado, la combinación debe mostrar las diferencias y pedir decisión.
- El formato debe seguir siendo portable si cambia el dominio de la aplicación.

## 14. Buscador y explorador de tarjetas

Buscador accesible con icono de lupa, con el estilo de la web. Puede inspirarse en el explorador de Anki, pero solo implementa la sintaxis definida aquí.

### 14.1. Arquitectura del parser

Tokenizador → parser → AST → validador semántico → evaluador sobre índices locales, cada pieza con pruebas propias. Sin `eval`, sin expresiones regulares del usuario y sin interpretar toda la sintaxis con expresiones regulares improvisadas. La gramática formal (EBNF) se entrega en la fase de diseño.

### 14.2. Sintaxis y precedencia

Texto, frases entre comillas, AND implícito y explícito, OR, negación con `-` o `NOT`, paréntesis, comodines `*` (cero o más caracteres) y `_` (exactamente uno), y `w:` para palabra completa.

Precedencia: paréntesis > NOT > AND > OR. Ejemplo: `agua OR vapor combustion` = `agua OR (vapor AND combustion)`.

**Casos límite definidos:**

- Comillas sin cerrar, paréntesis desequilibrados, OR o AND sin operandos u operadores consecutivos: error claro con la posición. Nunca resultados silenciosamente incorrectos.
- Comillas dentro de un valor: escapar con `\"`. Dos puntos dentro de un valor: ponerlo entre comillas.
- Nombre de campo con espacios o caracteres especiales: `field["Texto de la pregunta"]:"agua potable"`; `]` y `"` dentro del nombre se escapan con `\`.
- Los comodines se admiten en valores de campo, etiquetas y mazos, no en nombres de campo.

### 14.3. Normalización

Insensible a mayúsculas y a tildes en vocales; sensible a la diferencia entre `n` y `ñ` (`combustion` encuentra `combustión`; `ano` no encuentra `año`). Solo en el índice, nunca en el contenido mostrado. Sin stemming ni equivalencias lingüísticas.

### 14.4. Texto general y palabras

- `agua`: el término en cualquier campo indexado.
- `"agua caliente"`: secuencia contigua.
- `w:agua` y `w:"combustion interna"`: palabra o frase completa, delimitada por límites de palabra.

### 14.5. Búsqueda por campos

| Consulta | Significado |
| --- | --- |
| `Front:agua` | El campo contiene el término |
| `Front:"agua potable"` | El campo contiene la frase contigua |
| `Front:agua*`, `Front:*combustion*`, `Front:agua_` | Coincidencia con comodines sobre el valor completo del campo |
| `Front:=agua`, `Front:="agua potable"` | El valor completo del campo coincide |
| `Front:=""` | Campo vacío |
| `Front:*` | Campo no vacío |

El nombre debe existir en la nota. Si es ambiguo (nombres duplicados), error o identificación inequívoca.

### 14.6. Organización, estado y propiedades

- **Organización:** `tag:combustion`, `tag:"calderas/biomasa"` (incluye subetiquetas), `deck:"Instalaciones::Calderas"` (incluye submazos), `note:Basic`, `card:Reverse`; admiten comillas y comodines.
- **Estado:** `is:new`, `is:learn`, `is:relearning`, `is:review`, `is:due`, `is:suspended`, `is:conflict`, `is:orphan`. `is:due` = aprendizaje, reaprendizaje o revisión con vencimiento alcanzado (pasos cortos por instante real; intervalos de días por fecha de la cuenta), sin nuevas ni suspendidas. `is:conflict` funciona en cualquier estado.
- **Propiedades:** `ivl`, `due` (`due:today`, `due:overdue`, `due:<=2026-12-01`), `reps`, `lapses`, `nid`, `cid`; comparadores `=`, `!=`, `<`, `<=`, `>`, `>=` cuando tengan sentido; fechas ISO `YYYY-MM-DD` en la zona de la cuenta.

### 14.7. Fuera de alcance

Banderas, fechas de adición o edición, filtros históricos por valoración, expresiones regulares y operadores avanzados de Anki. No dedicar tiempo a ellos.

### 14.8. Pruebas del buscador

AND implícito y explícito, OR, NOT, paréntesis anidados, frases, comillas escapadas, comodines, campos con espacios, `=` y campos vacíos o no vacíos, etiquetas anidadas, mazos con espacios, tildes, n/ñ, fechas, comparadores, `w:` combinado con negación y agrupación, y todas las consultas inválidas de 14.2.

### 14.9. Indexación

Índices locales de IndexedDB sobre texto normalizado, campos, etiquetas, mazos, tipos de nota y tarjeta, estado, intervalo, fechas y estadísticas. Nunca búsquedas en Firestore.

### 14.10. Interfaz del explorador

Número de resultados, tabla, vista previa, campos, etiquetas, mazo, tipo de nota y de tarjeta, estado, intervalo y próximo vencimiento. Selección múltiple con: editar, suspender, reactivar, eliminar, cambiar de mazo y modificar etiquetas. Las operaciones destructivas piden confirmación.

### 14.11. Suspensión, eliminación y purga

**Suspender:** conserva identidad, historial, intervalo y fecha teórica; la tarjeta sale de sesiones y planificador; es una operación sincronizable. **Reactivar:** no reinicia el aprendizaje ni cambia el intervalo; si su fecha teórica ya pasó, entra como atrasada; si no, conserva su programación.

**Eliminar:** crea un tombstone con entidad, `operationId`, revisión de origen, fecha y dispositivo. Desaparece de la vista, pero historial y progreso se conservan y la eliminación se puede deshacer. Ninguna operación antigua de otro dispositivo puede resucitar la entidad (12.5). Los tombstones se incluyen en instantáneas y copias. Eliminar una nota elimina sus tarjetas, con la misma posibilidad de deshacer.

**Purgar:** solo mediante una acción explícita y confirmada, que borra definitivamente los datos recuperables de lo eliminado. Las generaciones antiguas, los datos locales de otra cuenta y los dispositivos desvinculados nunca se purgan automáticamente.

## 15. Interfaz de estudio y edición

### 15.1. Pantalla de estudio

Pregunta, botón para revelar y, solo tras revelar, Otra vez, Difícil y Bien. No existe una cuarta respuesta «Fácil».

La pregunta y la respuesta se muestran centradas en el área principal. La respuesta se revela debajo de la pregunta, separada por una línea horizontal fina, sin rótulo «Respuesta» y sin una pregunta auxiliar sobre cómo se recordó.

En la parte superior se muestra el nombre del mazo o submazo y, debajo de la barra superior y alineados a la izquierda, solo tres indicadores numéricos de las tarjetas que quedan pendientes en la lista del día: nuevas (azul), en aprendizaje/reaprendizaje (rojo) y en revisión (verde). Cada respuesta guardada retira la tarea atendida y reduce en una unidad el indicador de su categoría de origen, aunque la tarjeta conserve su fase. Los pasos cortos que vuelvan a vencer durante el mismo día pueden reintroducir la tarjeta en la lista cuando llegue su vencimiento. Estos indicadores no son totales de fase ni numeración de posición; no mostrar un formato «1/124». No llevan etiquetas ni leyenda. La biblioteca conserva por separado sus contadores de estado algorítmico definidos en 2.1.1.

En el primer paso de aprendizaje de una tarjeta nueva, los intervalos que aparecen dentro de los botones son: Otra vez = 15 min, Difícil = 12 h y Bien = 1 d. Los tres se obtienen del algoritmo definido en 8.2; no se sustituyen por valores de demostración ni por una fórmula diferente en la interfaz. La fila de botones usa el estilo compacto rectangular definido en 2.1.2. No mostrar un bloque de «Última acción», el rótulo «Respuesta», la pregunta «¿Cómo de bien la recordabas?» ni un botón «Fácil».

No se muestra numeración de posición en la sesión (por ejemplo, «Tarjeta 18 de la sesión»). Tras revelar, los tres botones de valoración se sitúan en una fila inferior equilibrada y muestran dentro de cada propio botón el intervalo calculado para esa respuesta, encima del texto «Otra vez», «Difícil» o «Bien». No colocar los intervalos fuera de los botones. Los valores visibles se calculan desde el estado real de la tarjeta y las reglas del apartado 8; nunca son textos fijos. Antes de revelar, la fila de valoraciones permanece oculta.

Se accede directamente al pulsar una fila de mazo en la biblioteca, sin pantalla intermedia de detalle. La pantalla de estudio es una vista contextual de la misma experiencia; incluye un retorno sencillo a la biblioteca, sin crear pestañas permanentes. La selección de un submazo inicia el estudio de ese submazo; la flecha de expansión/contracción es un control separado y no debe iniciar el estudio.

### 15.2. Atajos de teclado

Espacio para revelar u ocultar; `1` Otra vez, `2` Difícil, `3` Bien; en la fila numérica y en el teclado numérico. Nunca actúan si el foco está en un campo editable o en un control que necesita el teclado.

**Con el foco dentro del iframe:** los atajos deben seguir funcionando. La aplicación crea un `MessageChannel` y transfiere un puerto al iframe. Un script puente se inyecta **antes** que cualquier script de la plantilla, guarda el puerto en una closure inaccesible y escucha `keydown` en fase de captura. Solo reenvía pulsaciones con `event.isTrusted` y solo las acciones `reveal`, `hide`, `again`, `hard` y `good`. La aplicación ignora cualquier `postMessage` directo de esa ventana, valida estructura y acción, y comprueba que el estado de estudio la permite. No se permiten comandos arbitrarios.

**Respuesta escrita:** soportar `{{type:Campo}}` con un campo de entrada dentro del iframe y la comparación con el campo original. Mientras ese campo tenga el foco, ni el espacio ni los números actúan como atajos.

### 15.3. Edición durante el repaso

Editor integrado y expandible en la propia pantalla de estudio, sin cambiar de ruta. Permite editar texto, HTML, campos, cloze y multimedia. Actualiza la nota y sus tarjetas generadas, conservando el progreso cuando sea compatible (5.4). Incluye guardar, cancelar, deshacer cuando sea viable, protección contra cambios accidentales y aviso del número de tarjetas afectadas al editar plantillas. Editar no cuenta como respuesta ni altera las estadísticas de aprendizaje.

## 16. Firebase, seguridad y concurrencia

### 16.1. Firestore

Reutilizar el proyecto Firebase y la base existentes; no crear otra. Las reglas garantizan que cada usuario solo accede a `users/{su uid}`.

| Validación | Dónde |
| --- | --- |
| UID, permisos y ruta | Reglas (obligatorio) |
| Tipos de campo, tamaño máximo, campos permitidos | Reglas |
| Paquetes inmutables (solo `create`, sin `update`) | Reglas |
| `deviceId` registrado y no desvinculado | Reglas |
| Coherencia de secuencias, hashes y contenido de operaciones | Cliente, solo para detectar errores |
| Legitimidad de las respuestas de estudio | No garantizable sin servidor de confianza |

No prometer protección frente a un usuario autenticado que manipule su propio cliente. Sin secretos ni credenciales privilegiadas en el cliente. No tratar contadores del cliente como prueba de actividad.

### 16.2. App Check

Opcional y nunca obligatorio. Antes de activar enforcement: proveedor elegido, configuración necesaria, cuota gratuita vigente, comportamiento al superarla o si el proveedor cae, impacto en el uso normal y configuración de desarrollo con token de depuración. Si no se garantiza coste cero, desactivado sin afectar a Monkey.

### 16.3. Persistencia y transacciones de Firestore

No usar la persistencia offline del SDK para el progreso: la fuente es el registro local de Monkey. Transacciones de Firestore solo para comprobar estado remoto antes de modificarlo (lease, activación): requieren conexión, pueden repetirse, deben ser idempotentes y sin efectos externos. Nunca para cada respuesta.

### 16.4. Concurrencia entre pestañas

Las pestañas del mismo perfil comparten base y `deviceId`. Usar `BroadcastChannel`, Web Locks para operaciones críticas, transacciones de IndexedDB, `operationId` y exclusión mutua para sincronización, importación, restauración y migración. Sin Web Locks: lease en IndexedDB con caducidad y token de fencing. Ante `versionchange`, cerrar conexiones y coordinar la actualización. Dos pestañas no pueden responder a la vez la misma tarjeta: la segunda falla con conflicto de revisión local y recarga el estado.

### 16.5. Identidad de dispositivo

Un dispositivo es una instalación de Monkey en un perfil de navegador: perfiles o navegadores distintos son dispositivos distintos. `deviceId` es un UUID persistente. Para dimensionar cuotas se asume un máximo de 5 vinculados por cuenta (configurable); al alcanzar el límite, pedir desvincular uno. Si un dispositivo pierde su base local, se registra como dispositivo nuevo y se recupera desde una instantánea o una copia; el antiguo queda inactivo. La gestión no requiere que todos estén conectados.

## 17. Aislamiento del contenido importado y CSP

El contenido de Anki es no confiable.

### 17.1. Iframe aislado

Iframe con `sandbox` sin `allow-same-origin`. Añadir `allow-scripts` solo si la plantilla necesita JavaScript. Nunca navegación superior, formularios, popups ni ventanas. El contenido no accede al DOM principal, cookies, IndexedDB, tokens ni APIs de Monkey. La única comunicación es el puente de 15.2.

### 17.2. CSP en GitHub Pages

GitHub Pages no permite cabeceras HTTP propias. La CSP de la aplicación va en `<meta http-equiv="Content-Security-Policy">` al principio de `<head>`, solo con directivas válidas por meta. No depender de `frame-ancestors`, `sandbox`, `report-uri` ni `report-to`. El aislamiento principal es el atributo `sandbox` del iframe. Un alojamiento con cabeceras propias es una opción futura, no una dependencia.

### 17.3. CSP del contenido importado

El documento del iframe tiene su propia CSP: bloquea conexiones de red, scripts externos, objetos, frames anidados, formularios, navegación y `eval`. Permite solo los scripts inline necesarios para el nivel de compatibilidad declarado y los medios locales autorizados mediante `data:`, o `blob:` creados dentro del propio iframe. El CSS importado no puede cargar recursos externos. Comprobar en navegadores reales que la política funciona; no asumirlo.

### 17.4. JavaScript de plantillas

Solo dentro del iframe, sin `allow-same-origin`, sin peticiones externas, sin código remoto y sin `unsafe-eval`. Si una plantilla necesita algo incompatible con el aislamiento, marcarla como parcial o no compatible en el informe (5.5); nunca relajar las protecciones.

### 17.5. Multimedia

Validar formato y tipo por contenido, no por extensión. No ejecutar archivos desconocidos. Mostrar los compatibles y ofrecer descarga del resto. SVG: sanear (scripts, atributos de evento, referencias externas) antes de previsualizar, o tratarlo solo como descarga.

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

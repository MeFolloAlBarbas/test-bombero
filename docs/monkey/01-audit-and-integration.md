<!-- Extracted verbatim from the master specification, lines 45-180. -->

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
